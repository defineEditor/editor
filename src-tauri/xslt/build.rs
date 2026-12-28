//! Compiles the vendored libxml2 and libxslt (see vendor/VENDORED.md) and the shim around them.

use std::{env, fs, path::Path};

fn sources(directory: &str) -> Vec<std::path::PathBuf> {
    let mut files: Vec<_> = fs::read_dir(directory)
        .expect(directory)
        .map(|entry| entry.expect(directory).path())
        .filter(|path| path.extension().is_some_and(|e| e == "c"))
        .collect();
    files.sort();
    files
}

fn build() -> cc::Build {
    let windows = env::var("CARGO_CFG_TARGET_OS").as_deref() == Ok("windows");
    let mut build = cc::Build::new();
    if env::var("CARGO_CFG_TARGET_ENV").as_deref() != Ok("msvc") {
        build.std("gnu11");
    }
    build
        .include("vendor/config")
        .include("vendor/libxml2/include")
        .include("vendor/libxml2")
        .include("vendor/libxslt")
        .define("LIBXML_STATIC", None)
        .define("LIBXSLT_STATIC", None)
        .define("LIBEXSLT_STATIC", None)
        .define("_REENTRANT", None);
    if !windows {
        build.define("_GNU_SOURCE", None);
    }
    build
}

fn library(name: &str, directory: &str) {
    build()
        .files(sources(directory))
        // Third party code, as released
        .warnings(false)
        .compile(name);
}

fn main() {
    println!("cargo::rerun-if-changed=c");
    println!("cargo::rerun-if-changed=vendor");
    assert!(Path::new("vendor/config/config.h").exists());
    // The order matters to the linker: users first
    let mut shim = build();
    if env::var("CARGO_CFG_TARGET_ENV").as_deref() == Ok("msvc") {
        // Its default does not know _Thread_local and _Alignas
        shim.std("c11");
    }
    shim.file("c/shim.c").warnings(true).compile("define_shim");
    library("define_exslt", "vendor/libxslt/libexslt");
    library("define_xslt", "vendor/libxslt/libxslt");
    library("define_xml2", "vendor/libxml2");
    if env::var("CARGO_CFG_TARGET_OS").as_deref() == Ok("windows") {
        println!("cargo::rustc-link-lib=bcrypt");
    } else {
        println!("cargo::rustc-link-lib=m");
    }
}
