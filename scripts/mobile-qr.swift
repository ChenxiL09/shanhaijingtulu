import CoreImage
import Foundation

// Keep the local network address on this Mac.
let filter = CIFilter(name: "CIQRCodeGenerator")!
filter.setValue(Data(CommandLine.arguments[1].utf8), forKey: "inputMessage")
filter.setValue("M", forKey: "inputCorrectionLevel")
let code = filter.outputImage!
let border = CIImage(color: CIColor.white).cropped(to: code.extent.insetBy(dx: -4, dy: -4))
let image = code.composited(over: border).transformed(by: CGAffineTransform(scaleX: 10, y: 10))
let context = CIContext(options: [.useSoftwareRenderer: true])
let png = context.pngRepresentation(of: image, format: .RGBA8, colorSpace: CGColorSpaceCreateDeviceRGB())!
FileHandle.standardOutput.write(png)
