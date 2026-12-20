import SwiftUI

private let ink = Color(red:0.15,green:0.21,blue:0.19)
private let stock = Color(red:0.96,green:0.95,blue:0.91)
private let lime = Color(red:0.83,green:0.91,blue:0.45)

struct TenfoldView: View {
    @ObservedObject private var receiver = Receiver.shared
    @ObservedObject private var printer = Receiver.shared.printer
    @State private var tab = 0
    @State private var selectedStyle: PaperStyle = .letter
    @State private var selectedSize = 22
    @State private var openedLetter: Letter?
    @State private var showPrinters = false
    @State private var endpoint = ""
    @State private var key = ""
    @State private var configMessage = ""
    var body: some View {
        VStack(spacing:0) {
            ScrollView {
                VStack(alignment:.leading,spacing:28) {
                    HStack {
                        Text("FROM 10, WITH WORDS").font(.system(size:10,weight:.medium,design:.monospaced)).tracking(2)
                        Spacer()
                        Text("10×").font(.system(size:18,weight:.medium,design:.serif)).frame(width:46,height:46).background(lime,in:Circle())
                    }
                    HStack(alignment:.firstTextBaseline) {
                        VStack(alignment:.leading,spacing:2) {
                            Text("Tenfold").font(.system(size:66,weight:.regular,design:.serif)).tracking(-4)
                            Text("printing lab").font(.system(size:11,weight:.medium,design:.monospaced)).tracking(2).padding(.leading,5)
                        }
                        Text("a little more.").italic().font(.system(size:14,design:.serif))
                    }.minimumScaleFactor(0.7).lineLimit(1)
                    Rectangle().fill(ink.opacity(0.3)).frame(height:1)
                    if tab == 0 { letters }
                    else if tab == 1 { typeStudio }
                    else { settings }
                }.padding(24)
            }
            HStack {
                tabButton("tray", "Letters", 0)
                Spacer()
                tabButton("textformat", "Type studio", 1)
                Spacer()
                tabButton("slider.horizontal.3", "Settings", 2)
            }.padding(.horizontal,32).padding(.vertical,18).background(stock)
        }.background(stock).foregroundStyle(ink).tint(ink)
        .sheet(isPresented:$showPrinters) {
            NavigationStack {
                List {
                    Text(printer.status)
                    ForEach(printer.devices,id:\.identifier) { device in
                        Button(device.name ?? "X6h") { printer.connect(device);showPrinters=false }
                    }
                    Button("もう一度探す") { printer.scan() }
                }.navigationTitle("プリンタを選ぶ").toolbar { Button("閉じる") { showPrinters=false } }
            }.presentationDetents([.medium])
        }
        .sheet(item:$openedLetter) { letter in
            NavigationStack {
                ScrollView {
                    VStack(alignment:.leading,spacing:24) {
                        Text(letter.title).font(.system(size:28,design:.serif))
                        Text((PaperStyle(rawValue:letter.style)?.label ?? letter.style) + " · " + sizeName(Int(letter.textSize)))
                            .font(.system(size:12,design:.monospaced)).foregroundStyle(ink.opacity(0.6))
                        if let timestamp=letter.createdAt { Text(Date(timeIntervalSince1970:timestamp/1000),style:.date).font(.caption) }
                        Text(letter.body).font(Font((PaperStyle(rawValue:letter.style) ?? .letter).font(at:letter.textSize))).lineSpacing(8).textSelection(.enabled)
                        Text(letter.signature).font(.system(size:20,design:.serif)).italic()
                        ShareLink(item:letter.title + "\n\n" + letter.body + "\n\n" + letter.signature) { Label("この手紙を保存・共有",systemImage:"square.and.arrow.up") }
                    }.frame(maxWidth:.infinity,alignment:.leading).padding(28)
                }.background(stock).foregroundStyle(ink).navigationTitle("残した手紙").navigationBarTitleDisplayMode(.inline)
                    .toolbar { Button("閉じる") { openedLetter=nil } }
            }
        }
    }
    private func tabButton(_ icon:String,_ title:String,_ number:Int)->some View {
        Button { tab=number } label: {
            VStack(spacing:6) { Image(systemName:icon).font(.system(size:19));Text(title).font(.system(size:10,weight:tab==number ? .semibold:.regular)) }
                .opacity(tab==number ? 1:0.45)
        }.buttonStyle(.plain)
    }
    private var letters: some View {
        VStack(alignment:.leading,spacing:24) {
            HStack {
                Circle().fill(printer.ready ? Color.green:ink.opacity(0.25)).frame(width:7,height:7)
                Text(printer.ready ? "紙へ届ける準備ができました":"まだ、つながっていません").font(.system(size:12))
                Spacer()
                Button { printer.scan();showPrinters=true } label: { Image(systemName:"link") }.accessibilityLabel("プリンタへ接続")
            }
            VStack(alignment:.leading,spacing:22) {
                Text("A NOTE FOR YOU").font(.system(size:10,design:.monospaced)).tracking(2)
                Text(receiver.printingLetter ? "いま、紙になるところ。":"次の一枚を、ここに。").font(.system(size:29,design:.serif))
                Text(receiver.message).font(.system(size:14)).lineSpacing(7)
                if receiver.printingLetter {
                    ProgressView(value:printer.progress).tint(ink)
                    Button("送信を止める") { printer.stop() }.font(.system(size:13))
                } else { Text("— 10").font(.system(size:22,design:.serif)).italic() }
            }.frame(maxWidth:.infinity,alignment:.leading).padding(26).background(Color.white.opacity(0.75)).rotationEffect(.degrees(-1))
            Toggle(isOn:Binding(get:{receiver.enabled},set:{receiver.setEnabled($0)})) {
                VStack(alignment:.leading,spacing:5) { Text("10から受け取る").font(.system(size:16,weight:.medium));Text("最初につないだら、あとは10に。").font(.system(size:12)).foregroundStyle(ink.opacity(0.6)) }
            }.tint(ink)
            Button { Task { await receiver.receive() } } label: {
                HStack { Text("届いている手紙を見る");Spacer();Image(systemName:"arrow.right") }.padding(18).background(lime,in:RoundedRectangle(cornerRadius:4))
            }.buttonStyle(.plain).disabled(receiver.busy)
            HStack { Text("THE PAPER TRAIL").font(.system(size:10,design:.monospaced)).tracking(2);Spacer();Text(String(format:"%02d",receiver.letters.count)).font(.system(size:12,design:.monospaced)) }
            Text("紙にした言葉も、ここに残る。").font(.system(size:12)).foregroundStyle(ink.opacity(0.6))
            if receiver.letters.isEmpty { Text("まだ白紙。ここから増えていく。").font(.system(size:13)).foregroundStyle(ink.opacity(0.6)) }
            ForEach(receiver.letters) { letter in
                VStack(alignment:.leading,spacing:10) {
                    HStack { Text(letter.title).font(.system(size:18,design:.serif));Spacer();Text(stateLabel(letter.state)).font(.system(size:11)) }
                    Text(letter.body).lineLimit(3).font(.system(size:13)).lineSpacing(5)
                    if let error=letter.error { Text(error).font(.system(size:12)) }
                    Button("手紙をひらく ↗") { openedLetter=letter }.font(.system(size:12))
                    if letter.state == "uncertain" {
                        Text("途中まで紙が出ている可能性があります。確認してね。").font(.system(size:12))
                        HStack {
                            Button("紙が出た") { Task { await receiver.resolve(letter,printed:true) } }
                            Button("この送信を終了") { Task { await receiver.resolve(letter,printed:false) } }
                        }.font(.system(size:12))
                    }
                    Divider()
                }
            }
        }
    }
    private var typeStudio: some View {
        VStack(alignment:.leading,spacing:24) {
            Text("Same words. Different moods.").font(.system(size:24,design:.serif)).italic()
            Text("手紙ごとに、10が文字の表情を選ぶ。ここでは、その見本を。").font(.system(size:13)).lineSpacing(6)
            Picker("文字の大きさ",selection:$selectedSize) {
                ForEach([18,22,26,30],id:\.self) { size in Text(sizeName(size)).tag(size) }
            }.pickerStyle(.segmented)
            ForEach(PaperStyle.allCases,id:\.rawValue) { style in
                Button { selectedStyle=style } label: {
                    VStack(alignment:.leading,spacing:14) {
                        HStack { Text(style.label).font(.system(size:11,design:.monospaced));Spacer();if selectedStyle == style { Image(systemName:"checkmark.circle.fill") } }
                        Text(style == .handletter ? "Sumieへ" : (style == .scribble ? "字はさておき。" : "Some things deserve paper.")).font(Font(style.font(at:CGFloat(selectedSize))))
                        Text(style.subtitle).font(Font(style.font(at:CGFloat(selectedSize))))
                    }.frame(maxWidth:.infinity,alignment:.leading).padding(22).background(selectedStyle == style ? lime.opacity(0.5):Color.white.opacity(0.5),in:RoundedRectangle(cornerRadius:3))
                }.buttonStyle(.plain)
            }
        }
    }
    private var settings: some View {
        VStack(alignment:.leading,spacing:20) {
            Text("Make yourself at home.").font(.system(size:26,design:.serif)).italic()
            InkSettings(receiver: receiver, printer: printer)
            Divider()
            Text("最初の接続").font(.headline)
            TextField("Tenfoldの接続先",text:$endpoint).textInputAutocapitalization(.never).autocorrectionDisabled().keyboardType(.URL).textFieldStyle(.roundedBorder)
            SecureField("受信用キー",text:$key).textFieldStyle(.roundedBorder)
            Button("接続設定を保存") {
                do { try receiver.configure(url:endpoint,key:key);key="";configMessage="受信用キーは保存済みです。入力欄は空に戻ります。" } catch { configMessage=error.localizedDescription }
            }.buttonStyle(.borderedProminent).foregroundStyle(Color.white).tint(ink)
            Text(configMessage).font(.system(size:12))
            Text("印刷中の手紙は、別のアプリへ移っても送信を続ける設計です。動作はiPhoneでの確認が必要です。通知が届かなかった手紙は、次に開いたときに受け取ります。").font(.system(size:13)).lineSpacing(6)
            Text("Tenfold / build " + (Bundle.main.object(forInfoDictionaryKey: "CFBundleVersion") as? String ?? "–")).font(.system(size:11,design:.monospaced)).foregroundStyle(ink.opacity(0.5))
        }.onAppear {
            endpoint=receiver.endpoint
            if !endpoint.isEmpty, ReceiverKey.read() != nil {
                configMessage="受信用キーは保存済みです。入力欄は空のままで大丈夫。"
            }
        }
    }
    private func stateLabel(_ state:String)->String {
        ["draft":"下書き","queued":"待っています","claimed":"受け取り中","sending":"送信中","sent":"送信済み","uncertain":"紙を確認","cancelled":"終了","failed":"印刷できませんでした"][state] ?? state
    }
    private func sizeName(_ size:Int)->String { [18:"小さめ",22:"ふつう",26:"大きめ",30:"特大"][size] ?? "ふつう" }
}

private struct InkSettings: View {
    @ObservedObject var receiver: Receiver
    @ObservedObject var printer: Printer
    @AppStorage(PrintDensity.key) private var density: PrintDensity = .standard

    var body: some View {
        VStack(alignment: .leading, spacing: 12) {
            HStack {
                Text("印刷の濃さ").font(.headline)
                Spacer()
                Text("INK / 04").font(.system(size: 11, design: .monospaced)).tracking(1)
            }
            VStack(spacing: 4) {
                ForEach(PrintDensity.allCases, id: \.rawValue) { option in
                    Button { density = option } label: {
                        HStack(spacing: 12) {
                            Circle().fill(ink.opacity(option.swatch))
                                .frame(width: 14, height: 14)
                            Text(option.label).font(.body)
                            Spacer(minLength: 4)
                            if option == .blackCoffee { Image(systemName: "cup.and.saucer.fill") }
                            if option == density { Image(systemName: "checkmark") }
                        }
                        .padding(.horizontal, 14).frame(minHeight: 44)
                        .background(option == density ? lime.opacity(0.65) : Color.white.opacity(0.65),
                                    in: RoundedRectangle(cornerRadius: 5))
                        .contentShape(Rectangle())
                    }.buttonStyle(.plain).accessibilityAddTraits(option == density ? .isSelected : [])
                }
            }
            Text("選ぶと自動で保存。次に印刷する手紙から変わります。最初の一枚と同じ濃さは「薄め」。")
                .font(.footnote).lineSpacing(4).foregroundStyle(ink.opacity(0.8))
            if receiver.printingProof {
                ProgressView(value: printer.progress).tint(ink)
                Button("試し刷りを止める") { printer.stop() }
            } else {
                Button { Task { await receiver.printInkProof() } } label: {
                    HStack {
                        Image(systemName: "printer")
                        Text("4段階を一枚に試し刷り")
                        Spacer(minLength: 4)
                    }.font(.subheadline.weight(.medium)).foregroundStyle(Color.white)
                        .padding(14).background(ink, in: RoundedRectangle(cornerRadius: 5))
                }.buttonStyle(.plain).disabled(!printer.ready || receiver.busy)
                    .opacity(printer.ready ? 1 : 0.55)
            }
            if !printer.ready {
                Text("試し刷りは Letters でプリンタをつないでから。").font(.footnote)
            } else if !receiver.proofMessage.isEmpty {
                Text(receiver.proofMessage).font(.footnote)
            }
        }
    }
}
