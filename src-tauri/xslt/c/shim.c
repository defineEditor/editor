/* The only C code of our own: one XSLT 1.0 transformation of two documents held in memory.
 * Nothing else can be read, nothing can be written and there is no network. */
#include <stdarg.h>
#include <stdint.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>

#include <libxml/parser.h>
#include <libxml/xmlIO.h>
#include <libxml/xmlmemory.h>
#include <libxslt/documents.h>
#include <libxslt/imports.h>
#include <libxslt/security.h>
#include <libxslt/transform.h>
#include <libxslt/xsltInternals.h>
#include <libxslt/xsltutils.h>
#include <libexslt/exslt.h>

#define XML_URI "define://inputs/define.xml"
#define XSL_URI "define://inputs/stylesheet.xsl"
#define PARSE_OPTIONS (XML_PARSE_NOENT | XML_PARSE_NOCDATA | XML_PARSE_NONET | XML_PARSE_NO_XXE)

enum { OK = 0, XML_MALFORMED = 1, STYLESHEET_BROKEN = 2, TRANSFORM_FAILED = 3, TOO_LARGE = 4 };

typedef struct {
    const char *xml;
    size_t xml_len;
    const char *xsl;
    size_t xsl_len;
    size_t max_memory;
    size_t max_output;
    unsigned long max_operations;
} defxslt_job;

typedef struct {
    char *data;
    size_t len;
    char encoding[64];
    char error[2048];
} defxslt_result;

/* State of the transformation running on this thread */
static _Thread_local const defxslt_job *job;
static _Thread_local xsltTransformContextPtr running;
static _Thread_local size_t used;
static _Thread_local int exhausted;
static _Thread_local char messages[2048];

/* Every allocation of the libraries is counted. Above the limit the transformation is told to
 * stop; far above it allocations fail. */
typedef union { size_t size; max_align_t align; } header;

static int account(size_t size) {
    if (job == NULL) return 1;
    if (used + size > job->max_memory) {
        exhausted = 1;
        if (running != NULL) running->state = XSLT_STATE_STOPPED;
        if (used + size > job->max_memory + job->max_memory / 4) return 0;
    }
    used += size;
    return 1;
}

static void release(size_t size) {
    used = used > size ? used - size : 0;
}

static void *counted_malloc(size_t size) {
    header *block;
    if (size > SIZE_MAX - sizeof(header) || !account(size)) return NULL;
    block = malloc(size + sizeof(header));
    if (block == NULL) return NULL;
    block->size = size;
    return block + 1;
}

static void counted_free(void *memory) {
    if (memory != NULL) {
        header *block = (header *) memory - 1;
        release(block->size);
        free(block);
    }
}

static void *counted_realloc(void *memory, size_t size) {
    header *block;
    size_t old;
    if (memory == NULL) return counted_malloc(size);
    block = (header *) memory - 1;
    old = block->size;
    if (size > SIZE_MAX - sizeof(header) || (size > old && !account(size - old))) return NULL;
    block = realloc(block, size + sizeof(header));
    if (block == NULL) return NULL;
    if (size < old) release(old - size);
    block->size = size;
    return block + 1;
}

static char *counted_strdup(const char *text) {
    size_t size = strlen(text) + 1;
    char *copy = counted_malloc(size);
    if (copy != NULL) memcpy(copy, text, size);
    return copy;
}

static void collect(void *unused, const char *format, ...) {
    size_t length = strlen(messages);
    va_list arguments;
    (void) unused;
    va_start(arguments, format);
    vsnprintf(messages + length, sizeof(messages) - length, format, arguments);
    va_end(arguments);
}

static void ignore_error(void *unused, const xmlError *error) {
    (void) unused;
    (void) error;
}

static xmlDocPtr parse(const char *data, size_t length, const char *uri, xmlDictPtr dict, int options, char *error, size_t error_size) {
    xmlParserCtxtPtr context = xmlNewParserCtxt();
    xmlDocPtr document;
    if (context == NULL) return NULL;
    if (dict != NULL) {
        xmlDictFree(context->dict);
        context->dict = dict;
        xmlDictReference(dict);
    }
    xmlCtxtSetErrorHandler(context, ignore_error, NULL);
    document = xmlCtxtReadMemory(context, data, (int) length, uri, NULL, options);
    if (document == NULL && error != NULL) {
        const xmlError *last = xmlCtxtGetLastError(context);
        if (last != NULL && last->message != NULL) {
            snprintf(error, error_size, "line %d, column %d: %s", last->line, last->int2, last->message);
        }
    }
    xmlFreeParserCtxt(context);
    return document;
}

static int is_input(const char *uri) {
    return uri != NULL && (strcmp(uri, XML_URI) == 0 || strcmp(uri, XSL_URI) == 0);
}

/* document(), xsl:import and xsl:include: the two inputs themselves and nothing else */
static xmlDocPtr load(const xmlChar *uri, xmlDictPtr dict, int options, void *context, xsltLoadType type) {
    (void) options;
    (void) context;
    (void) type;
    if (job == NULL || !is_input((const char *) uri)) {
        collect(NULL, "Not allowed to read %s\n", (const char *) uri);
        return NULL;
    }
    if (strcmp((const char *) uri, XML_URI) == 0) {
        return parse(job->xml, job->xml_len, XML_URI, dict, PARSE_OPTIONS, NULL, 0);
    }
    return parse(job->xsl, job->xsl_len, XSL_URI, dict, PARSE_OPTIONS, NULL, 0);
}

static int allow_inputs(xsltSecurityPrefsPtr prefs, xsltTransformContextPtr context, const char *value) {
    (void) prefs;
    (void) context;
    return is_input(value);
}

static xmlParserInputBufferPtr no_input(const char *uri, xmlCharEncoding encoding) {
    (void) uri;
    (void) encoding;
    return NULL;
}

static xmlOutputBufferPtr no_output(const char *uri, xmlCharEncodingHandlerPtr encoder, int compression) {
    (void) uri;
    (void) compression;
    xmlCharEncCloseFunc(encoder);
    return NULL;
}

static xsltSecurityPrefsPtr prefs;

/* Once, before anything else uses the libraries */
void defxslt_init(void) {
    xmlMemSetup(counted_free, counted_malloc, counted_realloc, counted_strdup);
    xmlInitParser();
    xsltInit();
    exsltRegisterAll();
    xmlParserInputBufferCreateFilenameDefault(no_input);
    xmlOutputBufferCreateFilenameDefault(no_output);
    xsltSetLoaderFunc(load);
    prefs = xsltNewSecurityPrefs();
    xsltSetSecurityPrefs(prefs, XSLT_SECPREF_READ_FILE, xsltSecurityForbid);
    xsltSetSecurityPrefs(prefs, XSLT_SECPREF_WRITE_FILE, xsltSecurityForbid);
    xsltSetSecurityPrefs(prefs, XSLT_SECPREF_CREATE_DIRECTORY, xsltSecurityForbid);
    xsltSetSecurityPrefs(prefs, XSLT_SECPREF_READ_NETWORK, allow_inputs);
    xsltSetSecurityPrefs(prefs, XSLT_SECPREF_WRITE_NETWORK, xsltSecurityForbid);
    xsltSetDefaultSecurityPrefs(prefs);
}

typedef struct {
    defxslt_result *result;
    size_t capacity;
    size_t limit;
    int overflow;
} sink;

static int sink_write(void *context, const char *data, int length) {
    sink *out = context;
    size_t needed = out->result->len + (size_t) length;
    if (needed > out->limit) {
        out->overflow = 1;
        return -1;
    }
    if (needed > out->capacity) {
        size_t capacity = out->capacity == 0 ? 65536 : out->capacity;
        char *grown;
        while (capacity < needed) capacity *= 2;
        grown = realloc(out->result->data, capacity);
        if (grown == NULL) return -1;
        out->result->data = grown;
        out->capacity = capacity;
    }
    memcpy(out->result->data + out->result->len, data, (size_t) length);
    out->result->len = needed;
    return length;
}

static int fail(defxslt_result *result, int status, const char *detail) {
    snprintf(result->error, sizeof(result->error), "%s", detail != NULL && detail[0] != 0 ? detail : messages);
    return status;
}

static int serialize(xmlDocPtr output, xsltStylesheetPtr style, const defxslt_job *request, defxslt_result *result) {
    const xmlChar *encoding;
    xmlCharEncodingHandlerPtr encoder = NULL;
    xmlOutputBufferPtr buffer;
    sink out = { result, 0, request->max_output, 0 };
    int written;

    XSLT_GET_IMPORT_PTR(encoding, style, encoding)
    snprintf(result->encoding, sizeof(result->encoding), "%s", encoding != NULL ? (const char *) encoding : "UTF-8");
    if (encoding != NULL && xmlStrcasecmp(encoding, BAD_CAST "UTF-8") != 0) {
        encoder = xmlFindCharEncodingHandler((const char *) encoding);
    }
    buffer = xmlOutputBufferCreateIO(sink_write, NULL, &out, encoder);
    if (buffer == NULL) return fail(result, TRANSFORM_FAILED, "out of memory");
    written = xsltSaveResultTo(buffer, output, style);
    if (xmlOutputBufferClose(buffer) < 0 || written < 0) {
        return out.overflow ? fail(result, TOO_LARGE, "the output is too large") : fail(result, TRANSFORM_FAILED, "the result could not be written");
    }
    return out.overflow ? fail(result, TOO_LARGE, "the output is too large") : OK;
}

static int run(const defxslt_job *request, defxslt_result *result) {
    char detail[1024] = "";
    xmlDocPtr xsl = NULL, xml = NULL, output = NULL;
    xsltStylesheetPtr style = NULL;
    int status;

    xsl = parse(request->xsl, request->xsl_len, XSL_URI, NULL, PARSE_OPTIONS, detail, sizeof(detail));
    if (xsl == NULL) return fail(result, STYLESHEET_BROKEN, detail);
    style = xsltParseStylesheetDoc(xsl);
    if (style == NULL || style->errors != 0) {
        /* The stylesheet owns the document once it was accepted */
        if (style == NULL) xmlFreeDoc(xsl);
        else xsltFreeStylesheet(style);
        return fail(result, STYLESHEET_BROKEN, NULL);
    }
    xml = parse(request->xml, request->xml_len, XML_URI, NULL, PARSE_OPTIONS, detail, sizeof(detail));
    if (xml == NULL) {
        status = fail(result, XML_MALFORMED, detail);
        goto done;
    }
    running = xsltNewTransformContext(style, xml);
    if (running == NULL || xsltSetCtxtSecurityPrefs(prefs, running) != 0) {
        status = fail(result, TRANSFORM_FAILED, "the transformation could not be prepared");
        goto done;
    }
    xsltSetTransformErrorFunc(running, NULL, collect);
    running->opLimit = request->max_operations;
    output = xsltApplyStylesheetUser(style, xml, NULL, NULL, NULL, running);
    if (exhausted) {
        status = fail(result, TOO_LARGE, "the transformation needs too much memory");
    } else if (output == NULL || running->state == XSLT_STATE_STOPPED) {
        status = fail(result, TRANSFORM_FAILED, NULL);
    } else {
        status = serialize(output, style, request, result);
    }

done:
    if (running != NULL) xsltFreeTransformContext(running);
    running = NULL;
    if (output != NULL) xmlFreeDoc(output);
    if (xml != NULL) xmlFreeDoc(xml);
    xsltFreeStylesheet(style);
    return status;
}

int defxslt_transform(const defxslt_job *request, defxslt_result *result) {
    int status;
    memset(result, 0, sizeof(*result));
    messages[0] = 0;
    used = 0;
    exhausted = 0;
    job = request;
    xsltSetGenericErrorFunc(NULL, collect);
    status = run(request, result);
    xmlResetLastError();
    job = NULL;
    if (status != OK) {
        free(result->data);
        result->data = NULL;
        result->len = 0;
    }
    return status;
}

void defxslt_free(char *data) {
    free(data);
}
