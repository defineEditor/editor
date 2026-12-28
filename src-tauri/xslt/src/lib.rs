//! XSLT 1.0 transformation with the vendored libxml2 and libxslt. Both documents may come from
//! other people: only the two of them can be read, nothing can be written, there is no network
//! access, and recursion, work, memory and output size are bounded.

use std::{
    ffi::{c_char, c_int, c_ulong, CStr},
    fmt,
    sync::Once,
    thread,
};

#[repr(C)]
struct Job {
    xml: *const u8,
    xml_len: usize,
    xsl: *const u8,
    xsl_len: usize,
    max_memory: usize,
    max_output: usize,
    max_operations: c_ulong,
}

#[repr(C)]
struct Outcome {
    data: *mut u8,
    len: usize,
    encoding: [c_char; 64],
    error: [c_char; 2048],
}

extern "C" {
    fn defxslt_init();
    fn defxslt_transform(job: *const Job, outcome: *mut Outcome) -> c_int;
    fn defxslt_free(data: *mut u8);
}

#[derive(Clone, Copy, Debug)]
pub struct Limits {
    /// Size of each of the two documents
    pub input: usize,
    /// Memory the libraries may hold during a transformation
    pub memory: usize,
    pub output: usize,
    /// Executed stylesheet instructions
    pub operations: u32,
}

impl Default for Limits {
    fn default() -> Self {
        Self {
            input: 128 << 20,
            memory: 1 << 30,
            output: 256 << 20,
            operations: 500_000_000,
        }
    }
}

#[derive(Debug)]
pub struct Output {
    pub data: Vec<u8>,
    /// The encoding the stylesheet asked for, "UTF-8" if it did not
    pub encoding: String,
}

#[derive(Debug, PartialEq)]
pub enum Error {
    MalformedXml(String),
    Stylesheet(String),
    Transform(String),
    TooLarge(String),
}

impl fmt::Display for Error {
    fn fmt(&self, f: &mut fmt::Formatter<'_>) -> fmt::Result {
        match self {
            Self::MalformedXml(detail) => write!(f, "The file is not well-formed XML: {detail}"),
            Self::Stylesheet(detail) => write!(f, "The stylesheet cannot be used: {detail}"),
            Self::Transform(detail) => write!(f, "The stylesheet could not be applied: {detail}"),
            Self::TooLarge(detail) => write!(f, "The file cannot be transformed: {detail}"),
        }
    }
}

impl std::error::Error for Error {}

fn text(buffer: &[c_char]) -> String {
    // The C side always terminates its strings
    let bytes = unsafe { CStr::from_ptr(buffer.as_ptr()) };
    bytes.to_string_lossy().trim().to_string()
}

fn run(xml: &[u8], stylesheet: &[u8], limits: Limits) -> Result<Output, Error> {
    let job = Job {
        xml: xml.as_ptr(),
        xml_len: xml.len(),
        xsl: stylesheet.as_ptr(),
        xsl_len: stylesheet.len(),
        max_memory: limits.memory,
        max_output: limits.output,
        max_operations: limits.operations as c_ulong,
    };
    let mut outcome = Outcome {
        data: std::ptr::null_mut(),
        len: 0,
        encoding: [0; 64],
        error: [0; 2048],
    };
    let status = unsafe { defxslt_transform(&job, &mut outcome) };
    let detail = text(&outcome.error);
    match status {
        0 => {
            let data = if outcome.data.is_null() {
                Vec::new()
            } else {
                unsafe { std::slice::from_raw_parts(outcome.data, outcome.len) }.to_vec()
            };
            unsafe { defxslt_free(outcome.data) };
            Ok(Output {
                data,
                encoding: text(&outcome.encoding),
            })
        }
        1 => Err(Error::MalformedXml(detail)),
        2 => Err(Error::Stylesheet(detail)),
        4 => Err(Error::TooLarge(detail)),
        _ => Err(Error::Transform(detail)),
    }
}

pub fn transform_with(xml: &[u8], stylesheet: &[u8], limits: Limits) -> Result<Output, Error> {
    static INIT: Once = Once::new();
    INIT.call_once(|| unsafe { defxslt_init() });
    let limit = limits.input.min(i32::MAX as usize);
    if xml.len() > limit || stylesheet.len() > limit {
        return Err(Error::TooLarge("the file is too large".into()));
    }
    // Deeply recursive templates need more stack than a thread has by default
    thread::scope(|scope| {
        thread::Builder::new()
            .name("xslt".into())
            .stack_size(64 << 20)
            .spawn_scoped(scope, || run(xml, stylesheet, limits))
            .map_err(|e| Error::Transform(e.to_string()))?
            .join()
            .map_err(|_| Error::Transform("the transformation failed".into()))?
    })
}

/// Blocks while working: call it off the UI thread.
pub fn transform(xml: &[u8], stylesheet: &[u8]) -> Result<Output, Error> {
    transform_with(xml, stylesheet, Limits::default())
}
