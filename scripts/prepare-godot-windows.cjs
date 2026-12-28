// Optional macOS/Linux packaging step. Stamp a private template copy before Godot embeds the PCK.
// NODE_PATH=/path/to/resedit-deps/node_modules node scripts/prepare-godot-windows.cjs source.exe copy.exe
const fs = require('node:fs');
const path = require('node:path');
const { Format, NtExecutableResource } = require('pe-library');
const { Resource } = require('resedit');
const preset = fs.readFileSync(path.join(__dirname, '../godot/export_presets.cfg'), 'utf8');
const field = key => preset.match(new RegExp('^application/' + key + '="([^"]*)"$', 'm'))[1];
const [input, output] = process.argv.slice(2);
// Only expose .rsrc to the resource writer. Godot's COFF symbols and embedded
// pack section must stay at their original offsets, even in a release build.
const bytes = new Uint8Array(fs.readFileSync(input)).buffer;
const dos = Format.getImageDosHeader(bytes);
const nt = Format.getImageNtHeadersByDosHeader(bytes, dos);
const sections = Format.getImageSectionHeadersByNtHeaders(bytes, dos, nt);
const kind = Format.ImageDirectoryEntry.Resource;
const dir = nt.optionalHeaderDataDirectory;
if (!nt.isValid() || dir.get(Format.ImageDirectoryEntry.Certificate).size) throw Error('Expected unsigned template');
const index = Array.from(sections).findIndex(s => s.name === '.rsrc');
const section = sections.get(index);
const data = Format.findImageSectionBlockByDirectoryEntry(bytes, dos, nt, kind);
if (!data || section.virtualAddress !== dir.get(kind).virtualAddress) throw Error('Unknown template format');
const block = {info: section, data};
const resources = NtExecutableResource.from({
  getAllSections: () => [block],
  getSectionByEntry: k => k === kind ? block : null,
});
const [info] = Resource.VersionInfo.fromEntries(resources.entries);
const locale = { lang: 1033, codepage: 1200 };
if (output) {
  info.setFileVersion(field('file_version'), locale.lang);
  info.setProductVersion(field('product_version'), locale.lang);
  info.setStringValues(locale, {
    ProductName: field('product_name'),
    FileDescription: field('file_description'),
    CompanyName: field('company_name'),
  });
  info.outputToResourceEntries(resources.entries);
  const result = resources.generateResourceData(section.virtualAddress, nt.optionalHeader.fileAlignment, true);
  if (result.bin.byteLength !== section.sizeOfRawData) throw Error('Version does not fit the template');
  sections.set(index, {...section, virtualSize: result.rawSize});
  dir.set(kind, {...dir.get(kind), size: result.rawSize});
  new Uint8Array(bytes).set(new Uint8Array(result.bin), section.pointerToRawData);
  fs.writeFileSync(output, Buffer.from(bytes), {flag: 'wx'});
} else {
  const strings = info.getStringValues(locale);
  for (const [key, name] of [['file_version','FileVersion'], ['product_version','ProductVersion'], ['product_name','ProductName']]) {
    if (strings[name] !== field(key)) throw Error(name + ' mismatch');
    console.log(name, strings[name]);
  }
}
