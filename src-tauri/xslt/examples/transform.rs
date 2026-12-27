//! transform <stylesheet.xsl> <input.xml> <output>: the same arguments as xsltproc -o, for comparisons.

fn main() {
    let args: Vec<_> = std::env::args_os().skip(1).collect();
    let [stylesheet, xml, output] = args.as_slice() else {
        panic!("usage: transform <stylesheet.xsl> <input.xml> <output>");
    };
    let stylesheet = std::fs::read(stylesheet).expect("stylesheet");
    let xml = std::fs::read(xml).expect("input");
    let start = std::time::Instant::now();
    match define_xslt::transform(&xml, &stylesheet) {
        Ok(result) => {
            eprintln!("{} bytes in {:?}", result.data.len(), start.elapsed());
            std::fs::write(output, result.data).expect("output");
        }
        Err(error) => {
            eprintln!("{error}");
            std::process::exit(1);
        }
    }
}
