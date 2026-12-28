// Is this usable as the name of one file, on Linux as well as on Windows? Used for names which come
// from study data, identifiers and archives, so that they cannot lead out of their folder.
const isSafeFileName = name => typeof name === 'string' &&
    name.length > 0 && name.length <= 200 &&
    // eslint-disable-next-line no-control-regex
    !/[\\/:*?"<>|\x00-\x1f]/.test(name) &&
    !/[. ]$/.test(name) &&
    !/^(con|prn|aux|nul|com\d|lpt\d)(\.|$)/i.test(name);

export default isSafeFileName;
