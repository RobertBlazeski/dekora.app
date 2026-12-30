using System.Text;
using System.Text.Json;

namespace Dekora.Api.Services;

/// <summary>
/// „Составете свој букет“ on the server. The phone sends one code (the same one as in ?b=), the server reads it,
/// checks it against the owner's settings, works out the price and writes what has to be made.
/// The phone's own price is never used. Same numbers as sostavi.js, checked with builder-tests.json.
/// </summary>
public static class BouquetBuilder
{
    public const string ProductSlug = "buket-po-vasha-zelba";

    // ---------------------------------------------------------------- the owner's settings (builder.json, one JSON column)
    public sealed record Settings(
        bool On, int MaxExtras, int HeartFrom, int NameFrom, List<SizeRow> Sizes, List<Rose> Roses, List<Paper> Papers, List<Named> Satins, List<Named> Tufts,
        bool GypsophilaOn, bool RibbonOn, bool BowOn, bool CrownOn, bool ButterfliesOn, bool NameOn, decimal Crown, List<Butterfly> Butterflies, NameRule Name);
    /// <summary>One number of roses: its price, its width with the paper, and what the extras cost at that size.</summary>
    public sealed record SizeRow(int Roses, decimal Price, int Cm, decimal Gypsophila, decimal Bow);
    /// <summary>Shown = one of the dots; not shown = only when somebody asks for it by name. On = we have it.</summary>
    public sealed record Rose(string Mk, string En, string Sq, string Hex, string PluralMk, bool Shown, bool On);
    public sealed record Paper(string Mk, string En, string Sq, string Hex, bool Shown, bool On);
    public sealed record Named(string Mk, string En, string Sq, string Hex);
    public sealed record Butterfly(int Count, decimal Price);
    public sealed record NameRule(decimal PerCm, decimal From, decimal Each, double Low, double High, double One);

    // ---------------------------------------------------------------- one bouquet
    public sealed record Words(string Text, int Colour);
    public sealed record Design
    {
        public int Roses { get; init; }
        public bool Heart { get; init; }
        public IReadOnlyList<int> Colours { get; init; } = [];
        /// <summary>mix, ring, one (one special in the middle), half, in (a heart in the middle).</summary>
        public string Pattern { get; init; } = "mix";
        public int Paper { get; init; }
        public bool Squares { get; init; }
        public bool Gypsophila { get; init; }
        public Words? Ribbon { get; init; }
        public Words? Name { get; init; }
        public int? Bow { get; init; }
        public bool Crown { get; init; }
        public int Butterflies { get; init; }
        public string Message { get; init; } = "";
        public DateOnly? NeededBy { get; init; }
    }
    public sealed record Line(string Text, decimal Price);

    // ---------------------------------------------------------------- reading the code
    /// <summary>Null when the code is not a bouquet. What does not fit together is put right exactly as on the phone.</summary>
    public static Design? Read(string? code, Settings s)
    {
        if (string.IsNullOrWhiteSpace(code) || code.Length > 4000) return null;
        try
        {
            var b64 = code.Replace('-', '+').Replace('_', '/');
            var raw = Convert.FromBase64String(b64.PadRight(b64.Length + (4 - b64.Length % 4) % 4, '='));
            using var doc = JsonDocument.Parse(raw);
            var a = doc.RootElement;
            if (a.ValueKind != JsonValueKind.Array || a.GetArrayLength() < 13) return null;

            var n = Int(a[0]);
            if (n is null || s.Sizes.All(z => z.Roses != n)) return null;
            var roses = n.Value;
            var heart = Truthy(a[1]);
            var colours = a[2].ValueKind == JsonValueKind.Array
                ? a[2].EnumerateArray().Select(Int).Where(v => v >= 0 && v < s.Roses.Count).Select(v => v!.Value).Distinct().Take(3).ToList()
                : [];
            if (colours.Count == 0) return null;
            var pattern = a[3].ValueKind == JsonValueKind.String && a[3].GetString() is ("mix" or "ring" or "one" or "half" or "in") ? a[3].GetString()! : "mix";
            var paper = Int(a[4]) is { } p && p >= 0 && p < s.Papers.Count ? p : 0;
            var squares = a[5].ValueKind == JsonValueKind.String && a[5].GetString() == "S";
            var gypsophila = Truthy(a[6]);
            var ribbon = ReadWords(a[7], 28, s.Satins.Count);
            var name = roses >= s.NameFrom && ribbon is null ? ReadWords(a[8], 24, s.Tufts.Count) : null;
            if (name is not null) name = name with { Text = string.Concat(name.Text.Where(LetterTable.ContainsKey)) };
            int? bow = Int(a[9]) is { } o && o >= 0 && o < s.Satins.Count ? o : null;
            var crown = Truthy(a[10]);
            var butterflies = Int(a[11]) is { } f && s.Butterflies.Any(x => x.Count == f) ? f : 0;
            var message = a[12].ValueKind == JsonValueKind.String ? a[12].GetString()! : "";
            if (message.Length > 160) message = message[..160];
            DateOnly? by = a.GetArrayLength() > 13 && a[13].ValueKind == JsonValueKind.String && DateOnly.TryParseExact(a[13].GetString(), "yyyy-MM-dd", out var d) ? d : null;

            // at most three extras: the last ones in the list go
            int Extras() => (gypsophila ? 1 : 0) + (ribbon is null ? 0 : 1) + (bow is null ? 0 : 1) + (crown ? 1 : 0) + (butterflies > 0 ? 1 : 0) + (name is null ? 0 : 1);
            while (Extras() > s.MaxExtras)
            {
                if (name is not null) name = null;
                else if (butterflies > 0) butterflies = 0;
                else if (crown) crown = false;
                else if (bow is not null) bow = null;
                else if (ribbon is not null) ribbon = null;
                else gypsophila = false;
            }
            if (heart && roses < s.HeartFrom) roses = s.HeartFrom;
            if (roses < 12 && colours.Count > 2) colours = colours[..2];
            var can = Patterns(roses, heart, colours.Count, s);
            if (colours.Count < 2) pattern = "mix";
            else if (!can.Contains(pattern)) pattern = pattern == "in" && can.Contains("ring") ? "ring" : "mix";
            if (ribbon is not null && string.IsNullOrWhiteSpace(ribbon.Text)) ribbon = null;
            if (name is not null && string.IsNullOrWhiteSpace(name.Text)) name = null;

            return new Design
            {
                Roses = roses, Heart = heart, Colours = colours, Pattern = pattern, Paper = paper, Squares = squares, Gypsophila = gypsophila,
                Ribbon = ribbon, Name = name, Bow = bow, Crown = crown, Butterflies = butterflies, Message = message.Trim(), NeededBy = by,
            };
        }
        catch (Exception e) when (e is FormatException or JsonException or InvalidOperationException or ArgumentException) { return null; }
    }

    private static string[] Patterns(int roses, bool heart, int colours, Settings s) =>
        colours > 2 ? heart && roses < 25 ? ["mix"] : ["mix", "ring"]
        : roses < 8 ? ["mix", "one", "half"]
        : ["mix", "ring", "one", roses >= s.NameFrom && !heart ? "in" : "half"];
    private static int? Int(JsonElement e) => e.ValueKind == JsonValueKind.Number && e.TryGetInt32(out var v) ? v : null;
    private static bool Truthy(JsonElement e) => e.ValueKind == JsonValueKind.True || e.ValueKind == JsonValueKind.Number && e.GetDouble() != 0;
    private static Words? ReadWords(JsonElement e, int max, int colours)
    {
        if (e.ValueKind != JsonValueKind.Array || e.GetArrayLength() < 2 || e[0].ValueKind != JsonValueKind.String || Int(e[1]) is not { } c || c < 0 || c >= colours) return null;
        var t = e[0].GetString()!;
        return new Words(t.Length > max ? t[..max] : t, c);
    }

    // ---------------------------------------------------------------- can it be made
    /// <summary>Null = it can be ordered. Otherwise a sentence for the customer, in Macedonian.</summary>
    public static string? Problem(Design d, Settings s)
    {
        if (!s.On) return "Составувањето букет моментално не работи.";
        foreach (var c in d.Colours) if (!s.Roses[c].On) return $"Рози во боја „{Low(s.Roses[c].Mk)}“ моментално немаме.";
        if (!s.Papers[d.Paper].On) return $"Хартија „{Low(s.Papers[d.Paper].Mk)}“ моментално немаме.";
        if (d.Gypsophila && !s.GypsophilaOn) return "Гипсофила моментално немаме.";
        if (d.Ribbon is not null && !s.RibbonOn) return "Лента со текст моментално немаме.";
        if (d.Bow is not null && !s.BowOn) return "Сатенска машна врз розите моментално немаме.";
        if (d.Crown && !s.CrownOn) return "Златна круна моментално немаме.";
        if (d.Butterflies > 0 && !s.ButterfliesOn) return "Златни пеперутки моментално немаме.";
        if (d.Name is not null && !s.NameOn) return "Име од гипсофила моментално не правиме.";
        if (d.Name is not null && !Lettering(d, s).Fits) return "Името не собира на овој букет.";
        return null;
    }

    // ---------------------------------------------------------------- a name made of gypsophila
    // How far the roses reach from the middle, in cm. It belongs to the drawing: when the layout of 51 or 101 roses changes, these change too.
    private static double Reach(int roses, bool heart) => (roses, heart) switch { (51, false) => 23.4, (51, true) => 23.0921052631579, (101, false) => 42.00000000000001, (101, true) => 40.35087719298246, _ => 0 };

    public static (decimal Price, double HeightCm, bool Fits) Lettering(Design d, Settings s)
    {
        var q = s.Name;
        var t = string.Join(' ', d.Name!.Text.Split((char[]?)null, StringSplitOptions.RemoveEmptyEntries));
        var r = Reach(d.Roses, d.Heart);
        if (r == 0 || t.Length == 0) return (0, 0, false);
        // a special middle (one other rose, a heart) stays free, the name goes under it
        bool heart = d.Heart, under = d.Colours.Count == 2 && d.Pattern is ("one" or "in"), solo = t.Length == 1;
        double Wide(string l) => l.Sum(c => LetterTable[c].Wide / 1000d + (c == ' ' ? 0 : .055));

        double best = -1;
        // one row, or two when that gives bigger letters
        var ways = new List<string[]> { new[] { t } };
        var spaces = Enumerable.Range(1, Math.Max(0, t.Length - 1)).Where(i => t[i] == ' ').ToList();
        if (spaces.Count > 0)
        {
            var m = t.Length / 2d;
            var at = spaces.OrderBy(i => Math.Abs(i - m)).First();
            ways.Add([t[..at], t[(at + 1)..]]);
        }
        foreach (var rows in ways)
        {
            var two = rows.Length > 1;
            var w = rows.Max(Wide);
            var h = Math.Min(Math.Min(two ? r * .40 : solo ? r * .98 : r * .50, solo ? q.One : q.High),
                (two ? 1.58 : heart ? 1.60 : 1.84) * (under ? heart ? .70 : .80 : 1) * r / w * .7) * (under ? two ? .74 : solo ? .62 : .92 : 1);
            if (best < 0 || h > best * 1.02) best = h;
        }
        var cm = best / .7 * t.Sum(c => LetterTable[c].Stroke) / 1000d;
        var byStroke = (decimal)Math.Floor(cm * (double)q.PerCm / 10 + .5) * 10;
        var price = Math.Max(Math.Max(q.From, t.Count(c => c != ' ') * q.Each), byStroke);
        return (price, best, best >= q.Low);
    }

    // ---------------------------------------------------------------- price and words
    /// <summary>What the customer sees in the summary, the bag, the email and tracking. Without the shop's fee for lettering and card, which the order adds as for every gift.</summary>
    public static List<Line> Lines(Design d, Settings s)
    {
        var size = s.Sizes.First(z => z.Roses == d.Roses);
        var names = d.Colours.Select(c => s.Roses[c].PluralMk).ToList();
        var how = names.Count < 2 ? "" : ", " + d.Pattern switch { "in" => "срце во средината", "one" => $"една посебна, {names[1]}", "ring" => "венец", "half" => "половина", _ => "измешани" };
        var l = new List<Line>
        {
            new($"{Roses(d.Roses)}, {(d.Heart ? "срце" : "круг")}, околу {size.Cm} см, со машна на дршката", size.Price),
            new($"Рози: {And(names)}{how}{(d.Colours.Any(c => !s.Roses[c].Shown) ? " (боја по желба)" : "")}", 0),
            new($"Хартија: {Low(s.Papers[d.Paper].Mk)}, {(d.Squares ? "квадрати" : "триаголници")}{(s.Papers[d.Paper].Shown ? "" : " (боја по желба)")}", 0),
        };
        if (d.Gypsophila) l.Add(new("Гипсофила околу розите", size.Gypsophila));
        if (d.Ribbon is { } r) l.Add(new($"Лента „{r.Text.Trim()}“, {Low(s.Satins[r.Colour].Mk)}", 0));
        if (d.Name is { } n)
        {
            var (price, h, _) = Lettering(d, s);
            l.Add(new($"„{string.Join(' ', n.Text.Split((char[]?)null, StringSplitOptions.RemoveEmptyEntries))}“ од {Low(s.Tufts[n.Colour].Mk)} гипсофила, {Math.Floor(h + .5)} см", price));
        }
        if (d.Bow is { } b) l.Add(new($"Сатенска машна врз розите, {Low(s.Satins[b].Mk)}", size.Bow));
        if (d.Crown) l.Add(new("Златна круна", s.Crown));
        if (d.Butterflies > 0) l.Add(new(d.Butterflies == 1 ? "Златна пеперутка" : $"{d.Butterflies} златни пеперутки", s.Butterflies.First(x => x.Count == d.Butterflies).Price));
        return l;
    }
    public static decimal Price(Design d, Settings s) => Lines(d, s).Sum(x => x.Price);

    /// <summary>For Marija and Roki: the same lines, and how many roses of every colour the drawing has.</summary>
    public static string ForOwner(Design d, Settings s)
    {
        var t = Lines(d, s).Select(x => x.Text).ToList();
        if (d.Colours.Count > 1 && ColourCounts.TryGetValue($"{d.Roses},{(d.Heart ? 1 : 0)},{d.Pattern},{d.Colours.Count}", out var k))
            t[1] += $". На цртежот: {string.Join(", ", d.Colours.Select((c, i) => $"{k[i]} {s.Roses[c].PluralMk}"))}";
        if (d.NeededBy is { } by) t.Add($"Потребен до {by:dd.MM.yyyy}");
        return string.Join('\n', t);
    }

    private static string Roses(int n) => $"{n} {(n % 10 == 1 && n % 100 != 11 ? "роза" : "рози")}";
    private static string Low(string t) => t.Length == 0 ? t : char.ToLowerInvariant(t[0]) + t[1..];
    private static string And(IReadOnlyList<string> a) => a.Count < 3 ? string.Join(" и ", a) : string.Join(", ", a.Take(a.Count - 1)) + " и " + a[^1];

    // Letters that can be made: how wide, and how long the strokes are, in thousandths of the letter size (Onest 700). The same table is in the browser (LET).
    private static readonly Dictionary<char, (int Wide, int Stroke)> LetterTable = new()
    {
        ['0'] = (660, 1596), ['1'] = (390, 812), ['2'] = (561, 1389), ['3'] = (613, 1437), ['4'] = (637, 1469), ['5'] = (615, 1583), ['6'] = (624, 1651), ['7'] = (512, 1071), ['8'] = (625, 1723), ['9'] = (621, 1647),
        ['А'] = (711, 1590), ['Б'] = (677, 1840), ['В'] = (677, 1968), ['Г'] = (583, 1016), ['Д'] = (736, 2328), ['Ѓ'] = (583, 1175), ['Е'] = (621, 1646), ['Ж'] = (949, 2352), ['З'] = (656, 1560), ['Ѕ'] = (660, 1598),
        ['И'] = (754, 1865), ['Ј'] = (584, 1016), ['К'] = (673, 1564), ['Л'] = (701, 1622), ['Љ'] = (1004, 2326), ['М'] = (901, 2208), ['Н'] = (743, 1676), ['Њ'] = (1046, 2370), ['О'] = (773, 1794), ['П'] = (738, 1672),
        ['Р'] = (651, 1522), ['С'] = (720, 1494), ['Т'] = (595, 1096), ['Ќ'] = (673, 1723), ['У'] = (647, 1262), ['Ф'] = (870, 2153), ['Х'] = (669, 1485), ['Ц'] = (743, 1911), ['Ч'] = (686, 1365), ['Џ'] = (722, 1835),
        ['Ш'] = (995, 2475), ['ѐ'] = (575, 1355), ['Ѐ'] = (621, 1776), ['ѝ'] = (612, 1447), ['Ѝ'] = (754, 1995), ['а'] = (568, 1227), ['б'] = (606, 1650), ['в'] = (565, 1341), ['г'] = (449, 716), ['д'] = (623, 1686),
        ['ѓ'] = (449, 874), ['е'] = (575, 1225), ['ж'] = (807, 1673), ['з'] = (531, 1055), ['ѕ'] = (513, 1065), ['и'] = (612, 1317), ['ј'] = (268, 934), ['к'] = (571, 1138), ['л'] = (575, 1143), ['љ'] = (825, 1645),
        ['м'] = (728, 1529), ['н'] = (589, 1190), ['њ'] = (851, 1703), ['о'] = (599, 1199), ['п'] = (588, 1188), ['р'] = (620, 1549), ['с'] = (562, 1025), ['т'] = (500, 804), ['ќ'] = (571, 1297), ['у'] = (570, 1361),
        ['ф'] = (773, 2106), ['х'] = (560, 1043), ['ц'] = (610, 1389), ['ч'] = (546, 966), ['џ'] = (585, 1329), ['ш'] = (834, 1790), ['Ђ'] = (751, 1908), ['ђ'] = (605, 1724), ['Ћ'] = (751, 1662), ['ћ'] = (605, 1459),
        ['Й'] = (754, 2176), ['й'] = (612, 1621), ['Ъ'] = (751, 1636), ['ъ'] = (594, 1153), ['Ь'] = (662, 1489), ['ь'] = (547, 1071), ['Ы'] = (900, 2123), ['ы'] = (745, 1533), ['Э'] = (718, 1707), ['э'] = (556, 1105),
        ['Ю'] = (1014, 2514), ['ю'] = (817, 1747), ['Я'] = (702, 1796), ['я'] = (572, 1258), ['Ё'] = (621, 1922), ['ё'] = (575, 1502), ['Щ'] = (1015, 2728), ['щ'] = (857, 1991), ['A'] = (711, 1590), ['B'] = (677, 1965),
        ['C'] = (714, 1494), ['D'] = (730, 1806), ['E'] = (621, 1648), ['F'] = (604, 1306), ['G'] = (732, 1797), ['H'] = (743, 1676), ['I'] = (293, 700), ['J'] = (584, 1016), ['K'] = (672, 1564), ['L'] = (594, 1026),
        ['M'] = (899, 2209), ['N'] = (766, 1924), ['O'] = (773, 1794), ['P'] = (653, 1522), ['Q'] = (774, 1938), ['R'] = (689, 1792), ['S'] = (660, 1597), ['T'] = (595, 1096), ['U'] = (737, 1542), ['V'] = (715, 1383),
        ['W'] = (1004, 2611), ['X'] = (669, 1485), ['Y'] = (682, 1138), ['Z'] = (617, 1520), ['a'] = (568, 1223), ['b'] = (624, 1538), ['c'] = (562, 1026), ['d'] = (625, 1538), ['e'] = (575, 1225), ['f'] = (384, 984),
        ['g'] = (625, 1849), ['h'] = (605, 1351), ['i'] = (251, 674), ['j'] = (268, 935), ['k'] = (559, 1302), ['l'] = (251, 684), ['m'] = (852, 1770), ['n'] = (605, 1175), ['o'] = (599, 1198), ['p'] = (624, 1549),
        ['q'] = (625, 1553), ['r'] = (393, 690), ['s'] = (513, 1066), ['t'] = (366, 877), ['u'] = (585, 1098), ['v'] = (558, 998), ['w'] = (867, 1770), ['x'] = (560, 1043), ['y'] = (616, 1639), ['z'] = (510, 1066),
        ['Ë'] = (621, 1924), ['ë'] = (575, 1502), ['Ç'] = (714, 1761), ['ç'] = (562, 1293), ['Č'] = (714, 1664), ['č'] = (562, 1196), ['Ć'] = (714, 1624), ['ć'] = (562, 1156), ['Ž'] = (617, 1690), ['ž'] = (510, 1236),
        ['Š'] = (660, 1767), ['š'] = (513, 1236), ['Đ'] = (730, 1926), ['đ'] = (625, 1658), ['Ä'] = (711, 1866), ['ä'] = (568, 1500), ['Ö'] = (773, 2070), ['ö'] = (599, 1474), ['Ü'] = (737, 1818), ['ü'] = (585, 1375),
        ['ß'] = (652, 1767), ['&'] = (717, 1745), ['.'] = (281, 165), [','] = (301, 268), ['-'] = (465, 295), ['\''] = (247, 210), ['!'] = (304, 622), ['?'] = (530, 928), ['+'] = (592, 662), [' '] = (282, 0),
    };
    // roses, heart, pattern, number of colours → roses of every colour in the drawing
    private static readonly Dictionary<string, int[]> ColourCounts = new()
    {
        ["7,0,mix,2"] = [3, 4], ["7,0,one,2"] = [6, 1], ["7,0,half,2"] = [4, 3], ["11,0,mix,2"] = [5, 6], ["11,0,ring,2"] = [4, 7],
        ["11,0,one,2"] = [10, 1], ["11,0,half,2"] = [6, 5], ["15,0,mix,2"] = [8, 7], ["15,0,mix,3"] = [4, 5, 6], ["15,0,ring,2"] = [6, 9],
        ["15,0,ring,3"] = [1, 5, 9], ["15,0,one,2"] = [14, 1], ["15,0,half,2"] = [8, 7], ["15,1,mix,2"] = [8, 7], ["15,1,mix,3"] = [5, 6, 4],
        ["15,1,ring,2"] = [4, 11], ["15,1,one,2"] = [14, 1], ["15,1,half,2"] = [8, 7], ["25,0,mix,2"] = [13, 12], ["25,0,mix,3"] = [8, 8, 9],
        ["25,0,ring,2"] = [9, 16], ["25,0,ring,3"] = [1, 8, 16], ["25,0,one,2"] = [24, 1], ["25,0,half,2"] = [13, 12], ["25,1,mix,2"] = [13, 12],
        ["25,1,mix,3"] = [8, 8, 9], ["25,1,ring,2"] = [10, 15], ["25,1,ring,3"] = [1, 9, 15], ["25,1,one,2"] = [24, 1], ["25,1,half,2"] = [13, 12],
        ["35,0,mix,2"] = [17, 18], ["35,0,mix,3"] = [12, 12, 11], ["35,0,ring,2"] = [18, 17], ["35,0,ring,3"] = [7, 11, 17], ["35,0,one,2"] = [34, 1],
        ["35,0,half,2"] = [18, 17], ["35,1,mix,2"] = [18, 17], ["35,1,mix,3"] = [12, 11, 12], ["35,1,ring,2"] = [17, 18], ["35,1,ring,3"] = [5, 12, 18],
        ["35,1,one,2"] = [34, 1], ["35,1,half,2"] = [18, 17], ["51,0,mix,2"] = [25, 26], ["51,0,mix,3"] = [17, 18, 16], ["51,0,ring,2"] = [31, 20],
        ["51,0,ring,3"] = [16, 15, 20], ["51,0,one,2"] = [50, 1], ["51,0,in,2"] = [30, 21], ["51,1,mix,2"] = [25, 26], ["51,1,mix,3"] = [17, 17, 17],
        ["51,1,ring,2"] = [29, 22], ["51,1,ring,3"] = [13, 16, 22], ["51,1,one,2"] = [50, 1], ["51,1,half,2"] = [25, 26], ["101,0,mix,2"] = [50, 51],
        ["101,0,mix,3"] = [34, 33, 34], ["101,0,ring,2"] = [68, 33], ["101,0,ring,3"] = [41, 27, 33], ["101,0,one,2"] = [100, 1], ["101,0,in,2"] = [63, 38],
        ["101,1,mix,2"] = [50, 51], ["101,1,mix,3"] = [33, 34, 34], ["101,1,ring,2"] = [69, 32], ["101,1,ring,3"] = [43, 26, 32], ["101,1,one,2"] = [100, 1],
        ["101,1,half,2"] = [50, 51],
    };
}
