// Windows LAN launcher: one exe that serves the game to everyone on the same Wi-Fi. No install, no internet.
// Built by tools/release.mjs with the C# 5 compiler that ships with Windows, so keep to C# 5 syntax.
using System; using System.Collections.Concurrent; using System.Collections.Generic; using System.Diagnostics; using System.Drawing; using System.IO; using System.IO.Compression; using System.Linq; using System.Net; using System.Net.NetworkInformation; using System.Net.Sockets; using System.Reflection; using System.Security.Cryptography; using System.Text; using System.Text.RegularExpressions; using System.Threading; using System.Windows.Forms;
[assembly: AssemblyTitle("LAN launcher")]
static class Program {
  static readonly Dictionary<string, byte[]> Files = new Dictionary<string, byte[]>(); static readonly Dictionary<string, Room> Rooms = new Dictionary<string, Room>(); static readonly object Gate = new object(); static readonly Random Rng = new Random(); static int Port = 8420, Seq; static string Title = "LAN game";
  class Room { public string Code, Name = "Lobby"; public int N = 1; public Client Host; public Dictionary<string, Client> Guests = new Dictionary<string, Client>(); }
  class Client {
    public string Id; public Room Room; public bool IsHost; TcpClient tcp; Stream s; BlockingCollection<byte[]> q = new BlockingCollection<byte[]>();
    public Client(TcpClient t, Stream st) { tcp = t; s = st; Id = "p" + Interlocked.Increment(ref Seq); var w = new Thread(Pump); w.IsBackground = true; w.Start(); }
    // Each player has their own queue, so one stalled phone cannot hold up the others.
    void Pump() { try { foreach (var b in q.GetConsumingEnumerable()) s.Write(b, 0, b.Length); } catch { } try { tcp.Close(); } catch { } }
    public void Raw(byte op, byte[] b) { int n = b.Length; byte[] h; if (n < 126) h = new byte[] { (byte)(128 | op), (byte)n }; else if (n < 65536) h = new byte[] { (byte)(128 | op), 126, (byte)(n >> 8), (byte)n }; else h = new byte[] { (byte)(128 | op), 127, 0, 0, 0, 0, (byte)(n >> 24), (byte)(n >> 16), (byte)(n >> 8), (byte)n }; var f = new byte[h.Length + n]; Buffer.BlockCopy(h, 0, f, 0, h.Length); Buffer.BlockCopy(b, 0, f, h.Length, n); if (q.Count > 1500) { try { tcp.Close(); } catch { } return; } try { q.Add(f); } catch (InvalidOperationException) { } }
    public void Send(string t) { Raw(1, Encoding.UTF8.GetBytes(t)); }
    public void End() { try { q.CompleteAdding(); } catch { } }
  }
  static string Type(string p) { switch (Path.GetExtension(p)) { case ".html": return "text/html; charset=utf-8"; case ".js": return "text/javascript"; case ".css": return "text/css"; case ".svg": return "image/svg+xml"; case ".png": return "image/png"; case ".woff2": return "font/woff2"; case ".woff": return "font/woff"; case ".json": return "application/json"; case ".webmanifest": return "application/manifest+json"; default: return "application/octet-stream"; } }
  static string Str(string s) { var b = new StringBuilder("\""); foreach (var c in s) { if (c == '"' || c == '\\') b.Append('\\').Append(c); else if (c < 32) b.Append(' '); else b.Append(c); } return b.Append('"').ToString(); }

  static List<string> Addresses() {
    var all = new List<string>(); string best = null; try { using (var u = new Socket(AddressFamily.InterNetwork, SocketType.Dgram, ProtocolType.Udp)) { u.Connect("192.0.2.1", 9); best = ((IPEndPoint)u.LocalEndPoint).Address.ToString(); } } catch { } // Asks Windows which adapter it would use. Nothing is sent.
    foreach (var n in NetworkInterface.GetAllNetworkInterfaces().Where(n => n.OperationalStatus == OperationalStatus.Up && n.NetworkInterfaceType != NetworkInterfaceType.Loopback).OrderByDescending(n => n.GetIPProperties().GatewayAddresses.Count > 0)) foreach (var a in n.GetIPProperties().UnicastAddresses) if (a.Address.AddressFamily == AddressFamily.InterNetwork) { var t = a.Address.ToString(); if (!t.StartsWith("127.") && !t.StartsWith("169.254.")) all.Add(t); }
    if (best != null && all.Remove(best)) all.Insert(0, best); return all;
  }
  static string Urls() { return "[" + string.Join(",", Addresses().Select(a => "\"http://" + a + ":" + Port + "/\"")) + "]"; }

  static readonly List<string> FactoryLog = new List<string>();
  static readonly HashSet<string> FactorySeen = new HashSet<string>();
  static readonly Dictionary<string,Tuple<long,string>> Visitors = new Dictionary<string,Tuple<long,string>>();
  static bool Loaded;
  static byte[] Community(Stream s, Dictionary<string,string> h, string method) {
    string origin; int n;
    if (method!="POST" || h["Content-Type"]!="text/plain" || !int.TryParse(h["Content-Length"],out n) || n<1 || n>360 ||
        (h.TryGetValue("Origin",out origin) && origin!="http://"+h["Host"] && origin!="https://"+h["Host"])) throw new InvalidDataException();
    byte[] data=new byte[n];
    if(!Fill(s,data,n)) throw new EndOfStreamException();
    var m=Regex.Match(Encoding.ASCII.GetString(data),@"^([a-f0-9]{32})\|([0-9]{1,10})\|([a-z0-9]{0,24})\|([a-zA-Z0-9._-]{0,240})\|(-?[0-9]{1,4},-?[0-9]{1,4}|)\z");
    if(!m.Success) throw new InvalidDataException();
    string id;
    using(var hash=SHA256.Create()) id=BitConverter.ToString(hash.ComputeHash(Encoding.ASCII.GetBytes(m.Groups[1].Value))).Replace("-","").Substring(0,16).ToLowerInvariant();
    int start=int.Parse(m.Groups[2].Value);
    string nonce=m.Groups[3].Value, action=m.Groups[4].Value, pos=m.Groups[5].Value;
    lock(FactoryLog){
      long now=(DateTime.UtcNow.Ticks-621355968000000000L)/10000;
      string dir=Environment.GetEnvironmentVariable("TOY_FACTORY_DIR")??Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.UserProfile),".counterfeit");
      string file=Path.Combine(dir,"factory-v1.txt");
      if(!Loaded){
        Directory.CreateDirectory(dir);
        if(File.Exists(file))foreach(string r in File.ReadAllLines(file)){
          var a=r.Split(' '); if(a.Length!=4)continue;
          FactoryLog.Add(r);FactorySeen.Add(a[1]+" "+a[2]);
        }
        Loaded=true;
      }
      string key=id+" "+nonce;
      if(nonce!="" && action!="" && !FactorySeen.Contains(key)){
        string row=now+" "+key+" "+action;
        File.AppendAllText(file,row+"\n");FactoryLog.Add(row);FactorySeen.Add(key);
      }
      foreach(var k in Visitors.Keys.ToArray())if(Visitors[k].Item1<now)Visitors.Remove(k);
      if(pos!="")Visitors[id]=Tuple.Create(now+7000,pos);
      var live=string.Join(";",Visitors.Take(48).Select(v=>v.Key+","+v.Value.Item2));
      var header=now+" "+id+" "+FactoryLog.Count+" "+live;
      return Encoding.UTF8.GetBytes(string.Join("\n",new[]{header}.Concat(FactoryLog.Skip(start))));
    }
  }
  static void Serve(TcpClient tcp) {
    try {
      tcp.NoDelay = true; tcp.ReceiveTimeout = 15000; var s = tcp.GetStream(); var head = new List<byte>(); while (true) { int b = s.ReadByte(); if (b < 0 || head.Count > 16000) { tcp.Close(); return; } head.Add((byte)b); int n = head.Count; if (n > 3 && head[n - 1] == 10 && head[n - 2] == 13 && head[n - 3] == 10) break; }
      var lines = Encoding.UTF8.GetString(head.ToArray()).Split(new[] { "\r\n" }, StringSplitOptions.None); var first = lines[0].Split(' '); var h = new Dictionary<string, string>(StringComparer.OrdinalIgnoreCase); foreach (var l in lines.Skip(1)) { int i = l.IndexOf(':'); if (i > 0) h[l.Substring(0, i).Trim()] = l.Substring(i + 1).Trim(); } if (first.Length < 2) { tcp.Close(); return; }
      var path = Uri.UnescapeDataString(first[1].Split('?')[0]); if (h.ContainsKey("Sec-WebSocket-Key")) { Uri o; string org; if (h.TryGetValue("Origin", out org) && (!Uri.TryCreate(org, UriKind.Absolute, out o) || o.Authority != h["Host"])) { tcp.Close(); return; } Socketed(tcp, s, h["Sec-WebSocket-Key"]); return; }
      byte[] body; string type = "application/json", code = "200 OK"; if(path=="/factory/v1"){type="text/plain";body=Community(s,h,first[0]);} else if (path == "/lan.json") body = Encoding.UTF8.GetBytes("{\"lan\":true,\"urls\":" + Urls() + ",\"port\":" + Port + "}"); else if (path == "/rooms.json") lock (Gate) body = Encoding.UTF8.GetBytes("[" + string.Join(",", Rooms.Values.Select(r => "{\"code\":\"" + r.Code + "\",\"name\":" + Str(r.Name) + ",\"n\":" + r.N + "}")) + "]"); else { if (path == "/") path = "/index.html"; type = Type(path); if (!Files.TryGetValue(path.TrimStart('/'), out body)) { body = Encoding.UTF8.GetBytes("Not found"); code = "404 Not Found"; type = "text/plain"; } }
      var hd = Encoding.ASCII.GetBytes("HTTP/1.1 " + code + "\r\nContent-Type: " + type + "\r\nContent-Length: " + body.Length + "\r\nCache-Control: no-cache\r\nConnection: close\r\n\r\n"); s.Write(hd, 0, hd.Length); if (first[0] != "HEAD") s.Write(body, 0, body.Length); s.Flush(); tcp.Client.Shutdown(SocketShutdown.Send); tcp.Close();
    } catch { try { tcp.Close(); } catch { } }
  }
  static bool Fill(Stream s, byte[] b, int n) { int o = 0; while (o < n) { int r = s.Read(b, o, n - o); if (r <= 0) return false; o += r; } return true; }
  static void Socketed(TcpClient tcp, Stream s, string key) {
    string acc; using (var sha = SHA1.Create()) acc = Convert.ToBase64String(sha.ComputeHash(Encoding.ASCII.GetBytes(key + "258EAFA5-E914-47DA-95CA-C5AB0DC85B11"))); var hs = Encoding.ASCII.GetBytes("HTTP/1.1 101 Switching Protocols\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Accept: " + acc + "\r\n\r\n"); s.Write(hs, 0, hs.Length);
    tcp.ReceiveTimeout = 40000; var c = new Client(tcp, s); var parts = new MemoryStream(); var x = new byte[8];
    try { while (true) { if (!Fill(s, x, 2)) break; int op = x[0] & 15; bool fin = (x[0] & 128) != 0; if ((x[1] & 128) == 0) break; long n = x[1] & 127; if (n == 126) { if (!Fill(s, x, 2)) break; n = (x[0] << 8) | x[1]; } else if (n == 127) { if (!Fill(s, x, 8)) break; n = 0; for (int i = 0; i < 8; i++) n = (n << 8) | x[i]; } if (n < 0 || n > 2000000 || parts.Length + n > 4000000) break; var k = new byte[4]; if (!Fill(s, k, 4)) break; var b = new byte[n]; if (!Fill(s, b, (int)n)) break; for (int i = 0; i < b.Length; i++) b[i] ^= k[i & 3]; if (op == 8) break; if (op == 9) { c.Raw(10, b); continue; } if (op == 10) continue; parts.Write(b, 0, b.Length); if (fin) { var t = Encoding.UTF8.GetString(parts.ToArray()); parts.SetLength(0); On(c, t); } } } catch { }
    lock (Gate) { if (c.Room != null) { if (c.IsHost) { Rooms.Remove(c.Room.Code); foreach (var g in c.Room.Guests.Values) g.End(); } else if (c.Room.Guests.Remove(c.Id)) c.Room.Host.Send("{\"t\":\"left\",\"id\":\"" + c.Id + "\"}"); } } c.End();
  }
  const string Up = "{\"t\":\"up\",\"d\":", To = "{\"t\":\"to\",\"id\":\"";
  static string Field(string m, string k) { var r = Regex.Match(m, "\"" + k + "\":(?:\"((?:[^\"\\\\]|\\\\.)*)\"|(\\d+))"); return r.Success ? (r.Groups[2].Success ? r.Groups[2].Value : Regex.Unescape(r.Groups[1].Value)) : ""; }
  static void On(Client c, string m) {
    if (m.StartsWith(Up, StringComparison.Ordinal)) { if (c.Room != null && !c.IsHost) c.Room.Host.Send("{\"t\":\"up\",\"id\":\"" + c.Id + "\",\"d\":" + m.Substring(Up.Length)); return; }
    if (m.StartsWith(To, StringComparison.Ordinal)) { int e = m.IndexOf('"', To.Length); Client g; if (c.IsHost && e > 0 && string.CompareOrdinal(m, e, "\",\"d\":", 0, 6) == 0) { lock (Gate) c.Room.Guests.TryGetValue(m.Substring(To.Length, e - To.Length), out g); if (g != null) g.Send("{\"t\":\"down\",\"d\":" + m.Substring(e + 6)); } return; }
    lock (Gate) switch (Field(m, "t")) {
      case "host": if (c.Room != null) return; const string A = "ABCDEFGHJKMNPQRSTUVWXYZ"; string code; do code = new string(Enumerable.Range(0, 4).Select(i => A[Rng.Next(A.Length)]).ToArray()); while (Rooms.ContainsKey(code)); c.IsHost = true; c.Room = new Room { Code = code, Host = c }; Rooms[code] = c.Room; c.Send("{\"t\":\"room\",\"code\":\"" + code + "\"}"); break;
      case "join": Room r; if (c.Room != null) return; if (!Rooms.TryGetValue(Field(m, "code").ToUpperInvariant(), out r)) { c.Send("{\"t\":\"err\"}"); return; } c.Room = r; r.Guests[c.Id] = c; r.Host.Send("{\"t\":\"join\",\"id\":\"" + c.Id + "\"}"); c.Send("{\"t\":\"ok\"}"); break;
      case "kick": Client g; if (c.IsHost && c.Room.Guests.TryGetValue(Field(m, "id"), out g)) g.End(); break;
      case "title": if (c.IsHost) { var nm = Field(m, "name"); c.Room.Name = nm.Length > 24 ? nm.Substring(0, 24) : nm; int n; if (int.TryParse(Field(m, "n"), out n)) c.Room.N = n; } break;
    }
  }

  [STAThread] static void Main(string[] args) {
    var asm = Assembly.GetExecutingAssembly(); using (var z = new ZipArchive(asm.GetManifestResourceStream("game.zip"))) foreach (var e in z.Entries) using (var st = e.Open()) using (var ms = new MemoryStream()) { st.CopyTo(ms); Files[e.FullName] = ms.ToArray(); } using (var r = new StreamReader(asm.GetManifestResourceStream("title.txt"))) Title = r.ReadToEnd().Trim();
    bool quiet = args.Contains("--no-window"); var bind = args.Contains("--local") ? IPAddress.Loopback : IPAddress.Any; foreach (var a in args) { int p; if (int.TryParse(a, out p)) Port = p; }
    TcpListener l = null; for (int i = 0; i < 20 && l == null; i++) try { l = new TcpListener(bind, Port); l.ExclusiveAddressUse = true; l.Start(100); } catch (SocketException) { l = null; Port++; } if (l == null) { MessageBox.Show("Could not open a network port. Close other copies of the launcher and try again.", Title); return; }
    var accept = new Thread(() => { while (true) try { var c = l.AcceptTcpClient(); var t = new Thread(() => Serve(c), 262144); t.IsBackground = true; t.Start(); } catch { Thread.Sleep(20); } }); accept.IsBackground = true; accept.Start(); if (quiet) { Thread.Sleep(Timeout.Infinite); return; }
    Application.EnableVisualStyles(); Application.SetCompatibleTextRenderingDefault(false); var plum = Color.FromArgb(42, 29, 73); var milk = Color.FromArgb(255, 244, 226); var lamp = Color.FromArgb(255, 193, 99); var ips = Addresses(); var url = ips.Count > 0 ? "http://" + ips[0] + ":" + Port : "";
    var f = new Form { Text = Title, BackColor = plum, ForeColor = milk, ClientSize = new Size(560, 330), FormBorderStyle = FormBorderStyle.FixedSingle, MaximizeBox = false, StartPosition = FormStartPosition.CenterScreen, Font = new Font("Segoe UI", 11f), AutoScaleMode = AutoScaleMode.Dpi }; try { f.Icon = Icon.ExtractAssociatedIcon(Application.ExecutablePath); } catch { }
    f.Controls.Add(new Label { Text = "The toybox is open", Font = new Font("Segoe UI", 21f, FontStyle.Bold), AutoSize = true, Location = new Point(26, 20) });
    f.Controls.Add(new Label { Text = url == "" ? "This computer is not on a network. Connect to Wi-Fi or turn on a hotspot, then start the launcher again." : "On every phone or computer on the same Wi-Fi, open this in a browser:", AutoSize = false, Size = new Size(508, 46), Location = new Point(28, 72) });
    f.Controls.Add(new TextBox { Text = url, ReadOnly = true, BorderStyle = BorderStyle.None, BackColor = plum, ForeColor = lamp, Font = new Font("Segoe UI", 20f, FontStyle.Bold), Location = new Point(28, 116), Width = 504, TabStop = false });
    var go = new Button { Text = "Play on this computer", BackColor = lamp, ForeColor = Color.FromArgb(51, 38, 58), FlatStyle = FlatStyle.Flat, Font = new Font("Segoe UI", 12.5f, FontStyle.Bold), Size = new Size(260, 52), Location = new Point(28, 176) }; go.FlatAppearance.BorderSize = 0; go.Click += (s, e) => { try { Process.Start("http://localhost:" + Port + "/"); } catch { MessageBox.Show("Open http://localhost:" + Port + "/ in your browser.", Title); } }; f.Controls.Add(go);
    f.Controls.Add(new Label { Text = "Keep this window open while you play. If others cannot connect, allow the launcher through Windows Firewall when it asks, for private networks.", AutoSize = false, Size = new Size(508, 60), Location = new Point(28, 250), Font = new Font("Segoe UI", 10f) }); f.AcceptButton = go; Application.Run(f);
  }
}
