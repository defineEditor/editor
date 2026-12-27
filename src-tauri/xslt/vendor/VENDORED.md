# Vendored libxml2 and libxslt

Compiled by `../build.rs` with the hand written headers in `config/` and linked statically.
The directories hold only the sources and headers which are compiled.

| Library | Version | Source | SHA-256 of the archive | Licence |
|---|---|---|---|---|
| libxml2 | 2.15.4 | https://download.gnome.org/sources/libxml2/2.15/libxml2-2.15.4.tar.xz | 98087fd181d9070724f3fbc65c7377db03038eb92bd882374daff44940138821 | MIT, `libxml2/Copyright` |
| libxslt, libexslt | 1.1.45 | https://download.gnome.org/sources/libxslt/1.1/libxslt-1.1.45.tar.xz | 9acfe68419c4d06a45c550321b3212762d92f41465062ca4ea19e632ee5d216e | MIT, `libxslt/Copyright` |

Both checksums matched the published `.sha256sum` files.

## Patches

libxslt 1.1.45 has security problems which no upstream release fixes yet. `patches/` holds the ones
which Arch Linux carries (libxslt 1.1.45-5, checksums verified against its PKGBUILD), from
https://gitlab.archlinux.org/archlinux/packaging/packages/libxslt. They are **already applied** to
the sources here. They fix CVE-2026-9947, CVE-2026-11196, CVE-2026-125350, CVE-2026-153182,
CVE-2026-153231 and CVE-2026-153258.

## Updating

Check for new releases and new advisories from time to time. To update: download and verify the
archives, copy the same set of files, apply the patches which the new release does not contain,
compare `config/` with the new templates (`config.h.cmake.in`, `include/libxml/xmlversion.h.in`,
`xsltconfig.h.in`, `exsltconfig.h.in`), then run `cargo test --workspace` and the Windows cross-build.
