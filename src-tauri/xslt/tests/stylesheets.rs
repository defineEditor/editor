//! The application's fast copy of the stylesheet gives exactly the output of the original.

const ORIGINAL: &[u8] = include_bytes!("../../../app/static/stylesheets/define2-0.xsl");
const FAST: &[u8] = include_bytes!("../../stylesheets/define2-0.fast.xsl");
const DEFINES: [&str; 2] = [
    include_str!("fixtures/arm-non-ascii.xml"),
    include_str!("../../../test/fixtures/synthetic-define-2.0.xml"),
];

fn assert_same(xml: &str, what: &str) {
    let [original, fast] = [ORIGINAL, FAST]
        .map(|stylesheet| define_xslt::transform(xml.as_bytes(), stylesheet).unwrap());
    assert!(original.data.len() > 1000, "{what}: no output");
    assert!(original.data == fast.data, "{what}: the output differs");
}

/// The define with every element of a name changed by a function
fn change(xml: &str, element: &str, edit: impl Fn(&str) -> String) -> String {
    let start = format!("<{element} ");
    let mut parts = xml.split(start.as_str());
    let mut result = parts.next().unwrap().to_string();
    for part in parts {
        let (tag, rest) = part.split_once('>').unwrap();
        result += &format!("{start}{}>{rest}", edit(tag));
    }
    result
}

/// The value of the first attribute of a name
fn first(xml: &str, element: &str, attribute: &str) -> Option<String> {
    let tag = xml
        .split(&format!("<{element} "))
        .nth(1)?
        .split('>')
        .next()?;
    let value = tag.split(&format!("{attribute}=\"")).nth(1)?;
    Some(value.split('"').next()?.to_string())
}

#[test]
fn fast_copy_gives_the_same_output() {
    for (index, xml) in DEFINES.iter().enumerate() {
        assert_same(xml, &format!("define {index}"));
    }
}

#[test]
fn fast_copy_gives_the_same_output_for_faulty_defines() {
    let elements = [
        ("ItemGroupDef", "OID"),
        ("ItemGroupDef", "Name"),
        ("ItemDef", "OID"),
        ("ItemRef", "ItemOID"),
        ("CodeList", "OID"),
        ("CodeListItem", "CodedValue"),
        ("MethodDef", "OID"),
        ("def:CommentDef", "OID"),
        ("def:ValueListDef", "OID"),
        ("def:WhereClauseDef", "OID"),
        ("def:leaf", "ID"),
    ];
    let mut checked = 0;
    for (index, xml) in DEFINES.iter().enumerate() {
        for (element, attribute) in elements {
            let Some(value) = first(xml, element, attribute) else {
                continue;
            };
            let what = format!("define {index}, {element}/@{attribute}");
            let name = format!("{attribute}=\"");
            let with = |new: &dyn Fn(&str) -> String| {
                change(xml, element, |tag| match tag.split_once(name.as_str()) {
                    Some((before, after)) => {
                        let (old, rest) = after.split_once('"').unwrap();
                        format!("{before}{}{rest}", new(old))
                    }
                    None => tag.to_string(),
                })
            };
            assert_same(
                &with(&|_| format!("{name}{value}\"")),
                &format!("{what} repeated"),
            );
            assert_same(
                &with(&|old| format!("{name}{old}.x\"")),
                &format!("{what} dangling"),
            );
            assert_same(&with(&|_| format!("{name}\"")), &format!("{what} empty"));
            assert_same(&with(&|_| String::new()), &format!("{what} missing"));
            checked += 4;
        }
    }
    assert!(checked > 40, "only {checked} cases");
}
