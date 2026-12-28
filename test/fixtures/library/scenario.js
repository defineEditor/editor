// What the application does with the library. It was run on cla-wrapper 0.3.10 to write expected.json.
import { server, nciXml } from './api.js';

// Own properties in their order, with the class names; the core object is left out
const dump = value => {
    if (value === undefined) return '$undefined';
    if (value === null || typeof value !== 'object') return value;
    if (Array.isArray(value)) return value.map(dump);
    const result = value.constructor === Object ? {} : { $class: value.constructor.name };
    Object.keys(value)
        .filter(key => key !== 'coreObject')
        .forEach(key => {
            result[key] = dump(value[key]);
        });
    return result;
};

// As the cache of utils/cdiscLibraryUtils.js, records what it is asked for
const makeCache = log => {
    const store = new Map();
    const key = request => JSON.stringify([request.url, request.headers]);
    return {
        match: async request => {
            log.push(['match', request.url, Object.entries(request.headers)]);
            if (store.has(key(request))) {
                return { statusCode: 200, body: store.get(key(request)), headers: { 'content-type': 'application/json' } };
            }
        },
        put: async (request, response) => {
            log.push(['put', request.url, Object.entries(request.headers)]);
            store.set(key(request), response.body);
        },
    };
};

/**
 * @param {{ CdiscLibrary: any, parseNci: (coreObject: any, xml: string) => any,
 *     takeError: (coreObject: any) => string | undefined }} client
 */
export const runScenario = async ({ CdiscLibrary, parseNci, takeError }) => {
    const results = {};
    const cacheLog = [];
    const cache = makeCache(cacheLog);
    const library = (options = {}) => new CdiscLibrary({ apiKey: 'secret-key', cache, ...options });
    const step = async (name, action, mode = 'ok') => {
        server.mode = mode;
        server.log = [];
        cacheLog.length = 0;
        const cl = library();
        takeError(cl.coreObject);
        let value;
        try {
            value = dump(await action(cl));
        } catch (error) {
            value = { threw: error.constructor.name };
        }
        results[name] = {
            value,
            requests: server.log,
            cache: [...cacheLog],
            traffic: { ...cl.coreObject.traffic },
            stats: cl.getTrafficStats(),
            error: dump(takeError(cl.coreObject)),
        };
    };

    for (const mode of ['ok', '401', '404', 'offline', 'badjson', 'nooverall']) {
        await step(`check connection, ${mode}`, cl => cl.checkConnection(), mode);
    }
    await step('last updated', cl => cl.getLastUpdated());
    await step('last updated, offline', cl => cl.getLastUpdated(), 'offline');
    await step('last updated, 401', cl => cl.getLastUpdated(), '401');
    await step('products, offline', async cl => [await cl.getProductClasses(), cl.productClasses], 'offline');
    await step('products, 401', async cl => [await cl.getProductClasses(), cl.productClasses], '401');
    await step('full product, offline', cl => cl.getFullProduct('adamig-1-1'), 'offline');

    await step('products', async cl => {
        const classes = await cl.getProductClasses();
        const groups = Object.values(classes).map(item => Object.keys(item.getProductGroups()));
        const products = Object.values(classes).map(item =>
            Object.values(item.getProductGroups()).map(group => Object.keys(group.getProducts())));
        const again = (await cl.getProductClasses()) === classes;
        cl.reset();
        return { classes, groups, products, again, afterReset: cl.productClasses };
    });
    await step('products from the cache', cl => cl.getProductClasses());
    await step('aliases', async cl => {
        const aliases = ['adamig-1-1', 'ADaMIG-1.1', 'sdtmig3-3', 'sdtm-1-7', 'occds', 'adam-occds', 'sendig3-1', 'x-9'];
        const result = [];
        for (const alias of aliases) {
            result.push([alias, await cl.getFullProduct(alias, true)]);
        }
        return result;
    });

    for (const id of ['adamig-1-1', 'sdtmig-3-3', 'sdtm-1-7', 'cdashig-2-0', 'cdash-1-1', 'sdtmct-2023-12-15',
        'sdtmct-2022-12-16', 'sendig-3-1', 'adam-occds-1-0']) {
        await step(`product ${id}`, async cl => {
            const product = await cl.getFullProduct(id);
            const listed = (await cl.getProductClasses());
            return {
                product,
                inList: listed && (await cl.getFullProduct(id, true)) === product,
                dependencies: product.dependencies,
                itemGroups: product.datasetType === 'codelists' ? undefined : product.getCurrentItemGroups(),
            };
        });
    }

    await step('short list of a loaded product', async cl => {
        const product = await cl.getFullProduct('adamig-1-1');
        return product.getItemGroups({ type: 'short' });
    });
    for (const id of ['sdtmig-3-3', 'adamig-1-1', 'sendig-3-1']) {
        await step(`short list of ${id}`, async cl => (await cl.getFullProduct(id, true)).getItemGroups({ type: 'short' }));
    }

    await step('single datasets', async cl => {
        const product = await cl.getFullProduct('sdtmig-3-3', true);
        const result = [];
        for (const name of ['dm', 'CO', 'AE', 'DM', 'XX']) {
            result.push(await product.getItemGroup(name));
        }
        return { result, product };
    });
    await step('single data structure', async cl => {
        const product = await cl.getFullProduct('adamig-1-1', true);
        return { group: await product.getItemGroup('ADSL'), product };
    });
    await step('single domain', async cl => {
        const product = await cl.getFullProduct('cdashig-2-0', true);
        return { group: await product.getItemGroup('VS'), product };
    });
    await step('single dataset, 401', async cl => {
        const product = await cl.getFullProduct('sdtmig-3-3', true);
        server.mode = '401';
        cl.coreObject.cache = undefined;
        return product.getItemGroup('DM');
    });

    await step('ADaM items', async cl => {
        const group = await (await cl.getFullProduct('adamig-1-1')).getItemGroup('ADSL');
        const sets = group.getVariableSetList({ descriptions: true });
        return {
            sets,
            items: group.getItems(),
            bySet: Object.keys(sets).map(set => group.analysisVariableSets[set].getItems()),
            missing: await (await cl.getFullProduct('adamig-1-1')).getItemGroup('BDS'),
        };
    });
    await step('classes and matching', async cl => {
        const result = {};
        for (const id of ['sdtmig-3-3', 'sdtm-1-7', 'cdashig-2-0', 'cdash-1-1']) {
            const product = await cl.getFullProduct(id);
            result[id] = Object.values(product.dataClasses).map(dataClass => ({
                immediate: Object.keys(dataClass.getItems({ immediate: true })),
                items: dataClass.getItems(),
                groups: Object.values(dataClass.getItemGroups()).map(group => ({
                    name: group.name,
                    items: group.getItems(),
                    usubjid: group.findMatchingItems('USUBJID'),
                    dates: group.findMatchingItems('VSDAT').length,
                })),
            }));
        }
        return result;
    });
    await step('scenarios', async cl => {
        const group = await (await cl.getFullProduct('cdashig-2-0')).getItemGroup('VS');
        return Object.values(group.scenarios).map(scenario => [scenario.scenario, scenario.getItems()]);
    });

    await step('codelist of a variable', async cl => {
        const group = await (await cl.getFullProduct('sdtmig-3-3')).getItemGroup('DM');
        const item = Object.values(group.getItems()).find(variable => variable.name === 'SEX');
        const codeList = await item.getCodeList();
        return {
            codeList,
            terms: codeList.getFormattedTerms(),
            info: await cl.getFullProduct('sdtmct-2023-12-15', true),
            noCodeList: await Object.values(group.getItems())[0].getCodeList(),
        };
    });
    for (const mode of ['401', 'offline']) {
        await step(`codelist of a variable, ${mode}`, async cl => {
            const group = await (await library({ cache: undefined }).getFullProduct('sdtmig-3-3')).getItemGroup('TA');
            server.mode = mode;
            const item = Object.values(group.getItems())[1];
            item.coreObject = cl.coreObject;
            cl.coreObject.cache = undefined;
            return item.getCodeList();
        });
    }

    await step('NCI package', cl => parseNci(cl.coreObject, nciXml));

    await step('traffic units', async cl => [0, 1, 1024, 2000000, 3e9].map(incoming => {
        cl.coreObject.traffic = { incoming, outgoing: 0 };
        return cl.getTrafficStats();
    }));
    await step('given traffic', async () => {
        const cl = library({ traffic: { incoming: 5, outgoing: 7 }, baseUrl: 'https://example.org/api', apiKey: '' });
        await cl.getProductClasses();
        return { stats: cl.getTrafficStats(), traffic: cl.coreObject.traffic, error: takeError(cl.coreObject) };
    });

    return results;
};
