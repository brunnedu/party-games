// The questions of "Flunker". Never import this file in the app: it holds the
// answers. It only feeds the database migration (`npm run words`).
//
// Each fact was checked against the German Wikipedia article named with it
// (December 2026). Swiss spelling: "ss" instead of the sharp s, except in
// article names.
//
// Every question is a sentence with a blank (____), a short true answer, other
// spellings of it (a fake that close is turned away), three made-up answers the
// app can add when the players' fakes are too few, and a line shown afterwards.

/** [id, sentence, answer, variants, made-up answers, fact, Wikipedia article] */
export type QuestionEntry = readonly [
  number,
  string,
  string,
  readonly string[],
  readonly string[],
  string,
  string,
]

export const QUESTIONS_DE: readonly QuestionEntry[] = [
  // Animals
  [1, 'Wombats scheiden als einzige Tiere der Welt ____ in Würfelform aus.', 'Kot', ['Kacke', 'Dung', 'Köttel', 'Exkremente', 'Kothaufen'], ['Eier', 'Urin', 'Speichel'], 'Der Kot formt sich im Darm zu kleinen Würfeln, die nicht wegrollen: Wombats markieren damit ihr Revier.', 'Wombats'],
  [2, 'Ein Oktopus hat ____ Herzen.', 'drei', ['3'], ['zwei', 'vier', 'acht'], 'Zwei Herzen pumpen das Blut durch die Kiemen, ein drittes durch den übrigen Körper.', 'Kraken'],
  [3, 'Schmetterlinge schmecken mit den ____.', 'Füssen', ['Füsse', 'Beinen', 'Beine'], ['Flügeln', 'Fühlern', 'Augen'], 'Sinneszellen an den Füssen erkennen Zucker, sobald sich ein Schmetterling auf einer Blüte niederlässt.', 'Schmetterlinge'],
  [4, 'Grillen hören mit den ____.', 'Beinen', ['Beine', 'Vorderbeinen', 'Vorderbeine', 'Knien', 'Knie'], ['Flügeln', 'Fühlern', 'Augen'], 'Ihre «Ohren» sitzen in den Vorderbeinen.', 'Feldgrille'],
  [5, 'Bei Seepferdchen bringt das ____ die Jungen zur Welt.', 'Männchen', ['Männlein', 'Vater', 'Papa', 'Seepferdchenmännchen'], ['Weibchen', 'Alphatier', 'Rudel'], 'Das Weibchen legt die Eier in die Bruttasche des Männchens, und dieses trägt sie aus.', 'Seepferdchen'],
  [6, 'Ein Faultier klettert nur etwa einmal pro ____ vom Baum, um sein Geschäft zu erledigen.', 'Woche', ['Wochen', '7 Tage', 'sieben Tage'], ['Tag', 'Monat', 'Stunde'], 'Dafür steigt es mühsam zum Boden hinab, den Rest seines Lebens verbringt es fast bewegungslos im Geäst.', 'Faultiere'],
  [7, 'Eine Giraffe hat im Hals genauso viele Halswirbel wie der Mensch, nämlich ____.', 'sieben', ['7'], ['zwölf', 'vierzehn', 'zwanzig'], 'Die Wirbel der Giraffe sind dafür sehr viel länger.', 'Giraffen'],
  [8, 'Die Fingerabdrücke von ____ sehen denen von Menschen zum Verwechseln ähnlich.', 'Koalas', ['Koala', 'Koalabären', 'Koalabär'], ['Faultieren', 'Waschbären', 'Pinguinen'], 'Sie sind so fein gezeichnet, dass sie denen des Menschen verblüffend ähneln.', 'Koala'],
  [9, 'Das Horn eines Nashorns besteht aus demselben Stoff wie unsere Fingernägel, nämlich ____.', 'Keratin', ['Horn', 'Hornstoff', 'Hornsubstanz'], ['Knochen', 'Elfenbein', 'Kalk'], 'Anders als ein Geweih hat das Horn keinen Knochenkern und wächst ein Leben lang nach.', 'Nashörner'],
  [10, 'Kaiserpinguin-Männchen brüten das Ei auf ihren ____ aus.', 'Füssen', ['Füsse'], ['Flügeln', 'Rücken', 'Schultern'], 'Sie halten es dabei in einer warmen Bauchfalte, während die Weibchen im Meer jagen.', 'Kaiserpinguin'],
  [11, 'Unter dem Fell der Eisbären ist die Haut ____.', 'schwarz', ['dunkel', 'dunkelbraun'], ['rosa', 'grau', 'gelblich'], 'Das Fell selbst ist farblos und hohl, es streut das Licht nur so, dass es weiss aussieht.', 'Eisbär'],

  // Language and names
  [12, 'Das Wort «Quarantäne» kommt vom italienischen Wort für ____.', 'vierzig', ['40', 'vierzig Tage', '40 Tage'], ['zehn', 'dreissig', 'sieben'], 'Schiffe mussten in Venedig einst vierzig Tage warten, bevor sie einlaufen durften.', 'Quarantäne'],
  [13, 'Das tschechische Wort «robota», aus dem «Roboter» wurde, bedeutet ____.', 'Zwangsarbeit', ['Frondienst', 'Fronarbeit', 'Arbeit', 'Sklavenarbeit', 'Knechtschaft'], ['Maschine', 'Diener', 'Handwerk'], 'Weltbekannt wurde das Wort durch Karel Čapeks Theaterstück «R.U.R.» von 1920.', 'Roboter'],
  [14, 'Der Name «Schweiz» geht zurück auf den Kanton ____.', 'Schwyz', [], ['Uri', 'Zug', 'Bern'], 'Aus dem Namen dieses Kantons wurde mit der Zeit der Name der ganzen Eidgenossenschaft.', 'Schweiz'],
  [15, 'Der Name Victorinox geht auf den Vornamen der Mutter des Firmengründers zurück: ____.', 'Victoria', ['Viktoria'], ['Vreni', 'Verena', 'Veronika'], 'Karl Elsener benannte sein Messer 1909 nach ihr, «inox» für Edelstahl kam später dazu.', 'Victorinox'],
  [16, 'Der Name «Google» ist eine Abwandlung von ____.', 'Googol', [], ['Gigabyte', 'Galaxie', 'Gigant'], 'Ein Googol ist die Zahl 10 hoch 100, eine 1 mit hundert Nullen.', 'Googol'],
  [17, 'Die Suchmaschine Google hiess anfangs ____.', 'BackRub', ['Back Rub'], ['PageMaster', 'NetSpinner', 'LinkHound'], 'Der Name verwies darauf, dass die Suchmaschine Links zurückverfolgte.', 'Google'],
  [18, 'Amazon-Gründer Jeff Bezos nannte seine Firma zuerst ____.', 'Cadabra', ['Cadabra Inc', 'Cadabra.com'], ['Bücherwurm', 'Pageturner', 'Megastore'], 'Am Telefon wurde «Cadabra» gern als «Kadaver» verstanden, deshalb wurde daraus bald Amazon.', 'Liste von Unternehmen mit Namensherkunftserklärungen'],
  [19, 'Der Name «Lego» kommt vom dänischen «leg godt», das bedeutet ____.', 'spiel gut', ['spiele gut', 'spiel schön', 'spiele schön'], ['bau schön', 'steck zusammen', 'Stein auf Stein'], 'Der Tischler Ole Kirk Christiansen gab seinem Spielzeug 1934 diesen Namen.', 'Lego'],
  [20, 'Das Wort «Tohuwabohu» stammt aus dem ____.', 'Hebräischen', ['Hebräisch', 'Althebräischen', 'Althebräisch'], ['Jiddischen', 'Arabischen', 'Griechischen'], 'Es bedeutet «wüst und leer» und steht am Anfang der Bibel.', 'Tohuwabohu'],
  [21, 'Der Name «Kanada» geht auf ein indigenes Wort für ____ zurück.', 'Dorf', ['Siedlung', 'Ansiedlung'], ['Wald', 'Fluss', 'Schnee'], '«Kanata» bedeutete in der Sprache der Irokesen Dorf, und der Entdecker Jacques Cartier hielt es für den Namen des ganzen Landes.', 'Kanada'],
  [22, 'Das arabische Wort «Sahara» bedeutet einfach ____.', 'Wüste', ['Wüsten'], ['Sand', 'Hitze', 'Leere'], 'Die «Sahara-Wüste» heisst also eigentlich «Wüste-Wüste».', 'Sahara'],
  [23, 'Das Wort «Marmelade» kommt vom portugiesischen «marmelo», das bedeutet ____.', 'Quitte', ['Quitten', 'Quittenmus'], ['Orange', 'Honig', 'Zucker'], 'Ursprünglich war Marmelade also ein Mus aus Quitten.', 'Marmelade'],
  [24, 'Neben dem Bruttoinlandsprodukt kennt Bhutan das Bruttonational____.', 'glück', ['Glück', 'glueck'], ['stolz', 'frieden', 'wohl'], 'Der König von Bhutan prägte den Begriff in den 1970er-Jahren.', 'Bruttonationalglück'],
  [25, 'Auf Italienisch heisst das @-Zeichen «chiocciola», also ____.', 'Schnecke', ['Schnecken', 'Weinbergschnecke'], ['Muschel', 'Spirale', 'Wurm'], 'Im Deutschen nennt man das Zeichen dagegen Klammeraffe.', 'At-Zeichen'],
  [26, 'Der Name Bluetooth geht auf einen dänischen ____ zurück.', 'König', ['Wikingerkönig', 'Wikinger', 'Harald Blauzahn', 'Herrscher'], ['Admiral', 'Erfinder', 'Dichter'], 'Harald Blauzahn einte im 10. Jahrhundert Dänemark, das Logo besteht aus den Runen seiner Initialen.', 'Bluetooth'],
  [27, 'Die Bezeichnung «Spam» für unerwünschte Massenmails stammt aus einem Sketch von ____.', 'Monty Python', ['Monty Pythons', "Monty Python's Flying Circus"], ['Pink Floyd', 'Benny Hill', 'Mr. Bean'], 'In dem Sketch kommt in einem Café fast jedes Gericht mit Spam, einem Dosenfleisch, und die Gäste singen es immer lauter.', 'Spam'],
  [28, 'Micky Maus sollte ursprünglich ____ heissen.', 'Mortimer', ['Mortimer Mouse', 'Mortimer Maus'], ['Maximilian', 'Marvin', 'Mackie'], 'Walt Disneys Frau Lillian fand «Mortimer» zu steif, und er entschied sich für Mickey.', 'Micky Maus'],
  [29, 'Der Name James Bond stammt von einem amerikanischen ____.', 'Vogelkundler', ['Ornithologen', 'Ornithologe', 'Vogelforscher', 'Vogelkenner'], ['Bankier', 'Pfarrer', 'Spion'], 'Ian Fleming borgte sich den Namen von James Bond, dem Autor eines Buches über die Vögel der Westindischen Inseln.', 'James Bond'],
  [30, 'In «Donkey Kong» von 1981 hiess die Figur Mario noch ____.', 'Jumpman', ['Jump Man', 'Jump-Man'], ['Hüpfer', 'Springer', 'Kletterer'], 'Der Name Mario soll vom Vermieter des amerikanischen Nintendo-Lagers stammen.', 'Mario (Computerspielfigur)'],

  // Switzerland
  [31, 'Der längste Fluss, der ganz in der Schweiz verläuft, ist die ____.', 'Aare', [], ['Reuss', 'Limmat', 'Saane'], 'Sie ist 288 Kilometer lang und fliesst bei Koblenz in den Rhein.', 'Aare'],
  [32, 'Der höchste Berg der Schweiz heisst ____.', 'Dufourspitze', ['Monte Rosa', 'Dufour'], ['Matterhorn', 'Jungfrau', 'Finsteraarhorn'], 'Mit 4634 Metern ist sie nach General Guillaume-Henri Dufour benannt, dem Schöpfer der ersten Schweizer Landeskarte.', 'Dufourspitze'],
  [33, 'Der Gotthard-Basistunnel ist mit rund 57 Kilometern der längste ____ der Welt.', 'Eisenbahntunnel', ['Bahntunnel', 'Eisenbahn-Tunnel'], ['Strassentunnel', 'Wasserstollen', 'Kanal'], 'Er ist seit 2016 in Betrieb und führt bis zu 2300 Meter unter dem Berg hindurch.', 'Gotthard-Basistunnel'],
  [34, 'Die Schweizer Nationalhymne heisst ____.', 'Schweizerpsalm', ['Schweizer Psalm'], ['Rufst du mein Vaterland', 'Alpenpsalm', 'Heimatlied'], 'Seit 1981 ist der Schweizerpsalm die offizielle Landeshymne.', 'Schweizerpsalm'],
  [35, 'Die vierte Landessprache der Schweiz neben Deutsch, Französisch und Italienisch ist ____.', 'Rätoromanisch', ['Romanisch', 'Rumantsch', 'Bündnerromanisch'], ['Walliserdeutsch', 'Lombardisch', 'Okzitanisch'], 'Seit 1938 ist Rätoromanisch Landessprache.', 'Bündnerromanisch'],
  [36, 'Neben der Flagge des Vatikans ist die Schweizer Flagge die einzige ____ Nationalflagge der Welt.', 'quadratische', ['quadratisch', 'quadratischen', 'viereckige'], ['runde', 'dreieckige', 'zweiseitige'], 'Alle anderen Nationalflaggen sind Rechtecke, nur Nepal hat eine ganz eigene Form.', 'Flagge der Schweiz'],
  [37, 'Das Zeichen des Roten Kreuzes entstand, indem man die Farben der ____ Flagge vertauschte.', 'Schweizer', ['Schweiz', 'schweizerischen'], ['österreichischen', 'finnischen', 'schwedischen'], 'Der Gründer Henry Dunant war Schweizer, die Farben wurden ihm zu Ehren umgekehrt.', 'Rotes Kreuz'],
  [38, 'Die Kunstbewegung Dada wurde 1916 im Zürcher «Cabaret ____» gegründet.', 'Voltaire', ['Cabaret Voltaire'], ['Rousseau', 'Lenin', 'Zeppelin'], 'Hugo Ball und Emmy Hennings eröffneten es in der Spiegelgasse.', 'Dada'],
  [39, 'Als letzter Kanton führte ____ 1990 auf Anordnung des Bundesgerichts das Frauenstimmrecht ein.', 'Appenzell Innerrhoden', ['Appenzell', 'Innerrhoden', 'Appenzell I.Rh.', 'Appenzell IR'], ['Uri', 'Glarus', 'Obwalden'], 'Auf Bundesebene gilt das Frauenstimmrecht seit 1971.', 'Frauenstimmrecht in der Schweiz'],
  [40, 'Das Schweizer Getränk Rivella enthält als Besonderheit ____.', 'Milchserum', ['Molke', 'Süssmolke', 'Käsemolke'], ['Gerstenmalz', 'Fenchelextrakt', 'Hopfen'], 'Milchserum ist ein Nebenprodukt der Käseherstellung, Robert Barth erfand das Getränk 1952.', 'Rivella'],

  // Technology and firsts
  [41, 'Die erste Webcam der Welt filmte an der Universität Cambridge eine ____.', 'Kaffeemaschine', ['Kaffeekanne', 'Kaffee', 'Kaffeeautomat'], ['Zimmerpflanze', 'Wanduhr', 'Ampel'], 'Die Forschenden wollten nicht umsonst zur leeren Kanne laufen, und ab 1993 war das Bild im Web zu sehen.', 'Trojan Room Coffee Pot'],
  [42, 'Der erste Artikel, der 1974 im Supermarkt mit einem Strichcode gescannt wurde, war eine Packung ____.', 'Kaugummi', ['Kaugummis', 'Wrigleys', 'Juicy Fruit'], ['Zahnpasta', 'Cornflakes', 'Kaffee'], 'Es geschah am 26. Juni 1974 in einem Supermarkt in Troy im US-Bundesstaat Ohio.', 'Strichcode'],
  [43, 'Die erste SMS der Welt, 1992 verschickt, lautete «Merry ____».', 'Christmas', ['Weihnachten', 'Xmas'], ['Birthday', 'Easter', 'Weekend'], 'Neil Papworth schrieb sie am Computer und schickte sie an ein Handy, antworten konnte man damals noch nicht.', 'Short Message Service'],
  [44, 'Die erste Computermaus von 1964 hatte ein Gehäuse aus ____.', 'Holz', ['Holzgehäuse', 'Holzkiste', 'Holzkasten'], ['Aluminium', 'Plastik', 'Karton'], 'Douglas Engelbart baute sie mit zwei Rädern, die sich im rechten Winkel drehten.', 'Maus (Computer)'],
  [45, 'Das englische Wort «Bug» für einen Computerfehler wird oft auf eine ____ im Computer Mark II zurückgeführt.', 'Motte', ['Nachtfalter', 'Falter'], ['Spinne', 'Fliege', 'Ameise'], 'Das Team um Grace Hopper klebte 1947 eine Motte aus einem Relais ins Logbuch, das Wort für technische Fehler gab es aber schon früher.', 'Programmfehler'],
  [46, 'Als Nintendo 1889 gegründet wurde, stellte die Firma ____ her.', 'Spielkarten', ['Karten', 'Kartenspiele', 'Hanafuda', 'Hanafuda-Karten'], ['Schuhe', 'Seidenstoffe', 'Fahrräder'], 'Die Firma wurde in Kyoto als Hersteller japanischer Hanafuda-Karten gegründet.', 'Nintendo'],
  [47, '1930 löste das ____ Building in New York den Eiffelturm als höchstes Bauwerk der Welt ab.', 'Chrysler', [], ['Empire State', 'Woolworth', 'Flatiron'], 'Der Eiffelturm war seit seiner Eröffnung 1889 vierzig Jahre lang das höchste Bauwerk.', 'Eiffelturm'],
  [48, 'Die Internationale Raumstation umkreist die Erde etwa alle ____ Minuten einmal.', '90', ['91', '92', '93'], ['45', '120', '180'], 'Die Besatzung erlebt deshalb rund 16 Sonnenaufgänge pro Tag.', 'Internationale Raumstation'],

  // History and sport
  [49, 'Im Jahr 1932 verlor die australische Armee einen «Krieg» gegen ____.', 'Emus', ['Emu', 'Strausse'], ['Kängurus', 'Dingos', 'Kaninchen'], 'Soldaten mit Maschinengewehren schafften es nicht, die schnellen, weit verstreuten Vögel zu stoppen.', 'Emu-Krieg'],
  [50, 'Der gestohlene Fussball-WM-Pokal von 1966 wurde von einem Hund namens ____ gefunden.', 'Pickles', [], ['Rex', 'Lucky', 'Biscuit'], 'Der Collie schnüffelte das Päckchen mit dem Pokal unter einer Hecke in London auf, vier Monate vor der WM.', 'Pickles (Hund)'],
  [51, 'Von 1912 bis 1948 wurden bei den Olympischen Spielen auch Medaillen für ____ vergeben.', 'Kunst', ['Kunstwettbewerbe', 'Kunstwerke', 'Künste', 'Malerei', 'Architektur', 'Musik'], ['Kochkunst', 'Schach', 'Feuerwerke'], 'Es gab Medaillen für Architektur, Literatur, Musik, Malerei und Bildhauerei, die Werke mussten mit Sport zu tun haben.', 'Kunstwettbewerbe bei den Olympischen Spielen'],
  [52, 'Der kürzeste Krieg der Geschichte, 1896 zwischen Grossbritannien und Sansibar, dauerte nur rund ____ Minuten.', '40', ['38', '39', '41', '42', '43', '44', '45'], ['5', '15', '120'], 'Die Quellen sprechen von 38 bis 45 Minuten Beschuss des Sultanspalasts.', 'Britisch-Sansibarischer Krieg'],
  [53, 'Der «Hundertjährige Krieg» zwischen England und Frankreich dauerte in Wirklichkeit ____ Jahre.', '116', ['115', '117'], ['87', '132', '99'], 'Er zog sich von 1337 bis 1453 hin, mit mehreren Waffenstillständen.', 'Hundertjähriger Krieg'],
  [54, 'Die erste Fussball-Weltmeisterschaft fand 1930 in ____ statt.', 'Uruguay', [], ['Brasilien', 'Italien', 'England'], 'Der Gastgeber wurde in Montevideo gegen Argentinien auch gleich erster Weltmeister.', 'Fußball-Weltmeisterschaft 1930'],
  [55, 'Alle Nobelpreise werden in Stockholm verliehen, ausser der Friedensnobelpreis, der in ____ übergeben wird.', 'Oslo', [], ['Genf', 'Kopenhagen', 'Helsinki'], 'Alfred Nobel bestimmte in seinem Testament, dass ein norwegisches Komitee den Friedenspreis vergibt.', 'Nobelpreis'],
  [56, 'Albert Einstein erhielt den Nobelpreis nicht für die Relativitätstheorie, sondern für die Erklärung des ____.', 'Photoeffekts', ['Photoeffekt', 'Fotoeffekt', 'Fotoeffekts', 'photoelektrischen Effekts', 'photoelektrischen Effekt', 'lichtelektrischen Effekts', 'lichtelektrischen Effekt'], ['Magnetismus', 'Urknalls', 'Blitzes'], 'Den Physik-Nobelpreis 1921 bekam er für diese Arbeit von 1905.', 'Albert Einstein'],
  [57, 'Ein «Vomitorium» war im antiken Rom nicht zum Erbrechen da, sondern ein ____ im Theater.', 'Zugang', ['Durchgang', 'Eingang', 'Ausgang', 'Gang', 'Tunnel', 'Korridor'], ['Speiseraum', 'Brunnen', 'Heizraum'], 'Die Zuschauer «strömten» durch diese Gänge ins Freie, mit Erbrechen hatte das nichts zu tun.', 'Vomitorium'],
  [58, 'Die Marathonstrecke von 42,195 Kilometern geht auf die Olympischen Spiele 1908 in ____ zurück.', 'London', [], ['Athen', 'Paris', 'Stockholm'], 'Die Strecke führte vom Schloss Windsor ins Stadion und wurde später zur Norm.', 'Marathonlauf'],
  [59, 'Die ersten Basketballkörbe waren Körbe für ____.', 'Pfirsiche', ['Pfirsich', 'Pfirsichen', 'Pfirsichkörbe'], ['Äpfel', 'Wäsche', 'Kartoffeln'], 'James Naismith hängte 1891 zwei Pfirsichkörbe an die Brüstung einer Turnhalle.', 'Basketball'],
  [60, 'Grönland erhielt seinen Namen von ____, der damit Siedler anlocken wollte.', 'Erik dem Roten', ['Erik der Rote', 'Eric der Rote', 'Erik', 'Eric', 'Erik Thorvaldsson'], ['Leif Eriksson', 'Harald Blauzahn', 'Olaf dem Heiligen'], 'Er nannte die eisige Insel «Grünland», damit sie verlockender klang.', 'Grönland'],
  [61, 'Der Legende nach entdeckte der Hirte Kaldi den Kaffee, weil seine ____ nach dem Fressen der Früchte munter wurden.', 'Ziegen', ['Ziege', 'Geissen', 'Geiss', 'Geisse'], ['Schafe', 'Kamele', 'Esel'], 'Die Geschichte spielt in Äthiopien und ist wohl nur eine Legende.', 'Kaffee'],
  [62, 'In den 1830er-Jahren wurde Ketchup in den USA als ____ verkauft.', 'Medizin', ['Heilmittel', 'Arznei', 'Medikament', 'Tabletten', 'Pillen'], ['Farbe', 'Tinte', 'Waschmittel'], 'Der Arzt John Cook Bennett bot ab 1834 «Tomatenpillen» gegen Verdauungsbeschwerden an.', 'Ketchup'],

  // Geography, space and science
  [63, 'Die Hauptstadt Australiens heisst ____.', 'Canberra', [], ['Sydney', 'Melbourne', 'Perth'], 'Weil sich Sydney und Melbourne nicht einigen konnten, baute man als Kompromiss eine neue Stadt.', 'Canberra'],
  [64, 'Die Hauptstadt Brasiliens heisst ____.', 'Brasília', ['Brasilia'], ['Rio de Janeiro', 'São Paulo', 'Salvador'], 'Die Stadt wurde ab 1956 auf dem Reissbrett entworfen und 1960 Hauptstadt.', 'Brasília'],
  [65, 'Die meisten Zeitzonen der Welt hat nicht Russland und nicht die USA, sondern ____.', 'Frankreich', [], ['Australien', 'Kanada', 'China'], 'Wegen der Überseegebiete kommt Frankreich auf mindestens zwölf Zeitzonen.', 'Zeitzone'],
  [66, 'Die Flagge Nepals ist als einzige der Welt nicht ____.', 'rechteckig', ['viereckig', 'eckig', 'quadratisch'], ['gestreift', 'bunt', 'dreifarbig'], 'Sie besteht aus zwei übereinandergesetzten Wimpeln und zeigt Mond und Sonne.', 'Flagge Nepals'],
  [67, 'Auf der Venus dauert ein Tag länger als ein ____.', 'Jahr', ['Venusjahr', 'Jahr auf der Venus'], ['Monat', 'Jahrhundert', 'Jahrzehnt'], 'Die Venus dreht sich in 243 Erdtagen einmal um sich selbst, braucht für die Sonne aber nur 225.', 'Venus (Planet)'],
  [68, 'Der Planet Saturn ist weniger dicht als Wasser und würde deshalb in einer riesigen Badewanne ____.', 'schwimmen', ['schwimmt', 'treiben', 'oben schwimmen', 'obenauf schwimmen'], ['sinken', 'verdampfen', 'explodieren'], 'Seine mittlere Dichte beträgt nur 0,69 Gramm pro Kubikzentimeter.', 'Saturn (Planet)'],
  [69, 'Im Jahr 2006 wurde Pluto zum ____ umgestuft.', 'Zwergplaneten', ['Zwergplanet', 'Zwergplanetoiden'], ['Mond', 'Asteroiden', 'Kometen'], 'Die Internationale Astronomische Union entschied das im Jahr 2006.', 'Pluto'],
  [70, 'Die beiden Marsmonde heissen Phobos und ____.', 'Deimos', [], ['Ganymed', 'Titan', 'Charon'], 'Sie sind nach den Söhnen des Kriegsgottes benannt: Phobos bedeutet Furcht, Deimos Schrecken.', 'Phobos (Mond)'],
  [71, 'Bei Druck und Temperatur des ____ kann Wasser gleichzeitig fest, flüssig und gasförmig sein.', 'Tripelpunkts', ['Tripelpunkt', 'Tripelpunktes', 'Triplepunkt'], ['Siedepunkts', 'Schmelzpunkts', 'Taupunkts'], 'Für Wasser liegt er bei 0,01 Grad Celsius und sehr niedrigem Druck.', 'Tripelpunkt'],
  [72, 'Dass heisses Wasser unter Umständen schneller gefriert als kaltes, nennt man den ____-Effekt.', 'Mpemba', ['Mpemba-Effekt'], ['Leidenfrost', 'Coriolis', 'Doppler'], 'Er ist nach dem tansanischen Schüler Erasto Mpemba benannt, die Ursache ist bis heute umstritten.', 'Mpemba-Effekt'],
  [73, 'Botanisch gesehen gehören Bananen zu den ____.', 'Beeren', ['Beere'], ['Nüssen', 'Steinfrüchten', 'Hülsenfrüchten'], 'Erdbeeren sind dagegen keine Beeren, sondern Sammelnussfrüchte.', 'Bananen'],
] as const
