import Foundation
import PDFKit

struct Row: Codable { let y: Double; let text: String }
struct PageRows: Codable { let page: Int; let rows: [Row] }
struct DocumentRows: Codable { let source: String; let pages: [PageRows] }
struct Glyph { let x: CGFloat; let y: CGFloat; let width: CGFloat; let text: String }
let args = CommandLine.arguments
let workspace = URL(fileURLWithPath: args[1]).standardizedFileURL
var output: [DocumentRows] = []
for relative in args.dropFirst(2) {
 let url = workspace.appendingPathComponent(relative).standardizedFileURL
 guard url.path.hasPrefix(workspace.path + "/"), let pdf = PDFDocument(url: url) else { fatalError("Invalid PDF") }
 var pages: [PageRows] = []
 for i in 0..<pdf.pageCount {
  guard let page = pdf.page(at:i) else { fatalError("Missing page") }
  let bounds = page.bounds(for:.mediaBox)
  let selections = page.selection(for:bounds)?.selectionsByLine() ?? []
  var fragments: [(x:CGFloat,y:CGFloat,text:String)] = []
  for selection in selections {
   let rect=selection.bounds(for:page)
   if let text=selection.string { fragments.append((x:rect.minX,y:rect.midY,text:text)) }
  }
  fragments.sort { abs($0.y-$1.y)>3 ? $0.y>$1.y : $0.x<$1.x }
  var groups: [[(x:CGFloat,y:CGFloat,text:String)]]=[]
  for fragment in fragments {
   if let index=groups.indices.last, let first=groups[index].first, abs(first.y-fragment.y)<3 {groups[index].append(fragment)}
   else {groups.append([fragment])}
  }
  let rows=groups.map {group in Row(y:Double(group[0].y),text:group.sorted{$0.x<$1.x}.map{$0.text}.joined(separator:" "))}
  pages.append(PageRows(page:i+1,rows:rows))
 }
 output.append(DocumentRows(source:relative,pages:pages))
}
let encoder=JSONEncoder(); encoder.outputFormatting=[.prettyPrinted,.sortedKeys,.withoutEscapingSlashes]
FileHandle.standardOutput.write(try encoder.encode(output))
