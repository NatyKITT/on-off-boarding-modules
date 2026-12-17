# Changelog

Historie významných změn v aplikaci On-Off-Boarding Modul. Nejnovější verze nahoře.

## 0.19.1 – 2026-12-17

### Opravy

- **„Stáhnout vše" u dokumentů osoby stahovalo jen jeden soubor** – odkazy se v cyklu otevíraly v nové záložce (`target="_blank"`), což prohlížečův blokátor vyskakovacích oken bral jako víc oken najednou a povolil jen první. Opraveno na vynucené stažení (`download`), takže se teď stáhnou všechny dokumenty se správnými názvy; stejně opraveno i jednotlivé tlačítko „Stáhnout" u každého dokumentu.
- **Sjednocené a opravené názvy/tituly PDF souborů napříč appkou** – interní i veřejné stažení dokumentu, e-mailové přílohy (dokumenty, výstupní list), report a statistiky mají nově vždy v názvu i v interních metadatech PDF jméno dokumentu a zaměstnance, ne jen číslo záznamu.
- **Náhled žádosti o pracovnělékařskou prohlídku se po stažení nejmenoval podle dokumentu, ale jako nesrozumitelný řetězec** – appka stahovala PDF přes dočasnou blob adresu, která neumí přenést navržený název souboru; stahování teď čte název přímo z odpovědi serveru. Zároveň název souboru u náhledu už nezačíná zbytečně slovem „Náhled".
- **Osobní dotazník – pole vzdělání „Druh školy, výchovy, obor" rozděleno na „Název školy a fakulta" a „Název oboru"** – u dříve vyplněných dotazníků appka starou hodnotu automaticky doplní do pole oboru, takže otevření k úpravě ani uložení nic nerozbije.
- **Dotazník pro vedení mzdové agendy – zaškrtávátko „Jsem cizinec, nemám přidělené české rodné číslo" přejmenováno na „Nemám přidělené české rodné číslo"**, sjednoceno s Osobním dotazníkem (bez vazby na občanství).
- **Nový bod agendy výstupního listu „e-spis" u oddělení spisové služby se u rozpracovaných výstupních listů nikdy nepřidal a hlásil mylné „položku mezitím podepsal někdo jiný"** – appka brala výstupní list za uzavřený už při první jakékoli podepsané položce, což nastávalo prakticky hned na začátku. Nově se výstupní list bere za uzavřený (a nové řádky agendy se mu nepřidávají) až od chvíle, kdy už byly rozeslané pozvánky k podpisu – do té doby nové řádky agendy normálně přibývají a jde je podepsat.
- **Podpisové razítko žádosti o pracovnělékařskou prohlídku** – upravené písmo a velikost jména, zvětšené logo a lepší zarovnání k podpisové čáře.
- **Produkční build (`next build`) měl vypnutou kontrolu ESLintu kvůli pádu na chybě v `eslint-plugin-tailwindcss`** – skutečná příčina (nedohledání `tailwindcss` v izolovaném `node_modules`) opravena přes `.npmrc` (`shamefully-hoist=true`), takže ESLint může za buildu běžet dál jako dřív.

## 0.19.0 – 2026-12-16

### Nové

- **API tokeny a veřejné API 1.0** – administrátoři (role se správou uživatelů) mohou v Adminu vygenerovat API token napojený na konkrétního uživatele (zobrazí se v čistém textu jen jednou, appka ukládá jen hash a prefix), lze ho kdykoli zrušit. Nové verzované REST API (`/api/1.0/...`, dokumentace na `/api/1.0/doc`) umožňuje přes tento token číst data o nástupech, odchodech a zaměstnaneckých změnách (seznamy se stránkováním a filtry, detail záznamu) z externích systémů bez běžného přihlášení do appky.
- **Elektronický podpis žádosti o vstupní pracovnělékařskou prohlídku** – žádost už není nutné tisknout, nechat podepsat/orazítkovat a naskenovanou verzi nahrávat zpět; podpis (jméno a čas) se teď ukládá přímo v appce, appka před podpisem zkontroluje, že jsou vyplněné všechny potřebné údaje, podpis lze i zrušit. Přibylo tlačítko „Náhled žádosti" a možnost odeslat podepsané PDF rovnou e-mailem.
- **Nový typ zaměstnanecké změny „Návrat z mateřské/rodičovské dovolené"**, doplňující existující „Odchod na mateřskou/rodičovskou dovolenou" – se stejným zapojením do přehledů, filtrů, historie, statistik i e-mailových reportů.
- **Appka nově umí informovat vedoucího odboru i o zaměstnaneckých změnách** (dřív to uměla jen u nástupů a odchodů) – stejné okno pro ruční odeslání i pro automatickou notifikaci při změně údajů, se stavem odeslání přímo u záznamu.
- **Dotazník pro vedení mzdové agendy** – doplněna doručovací adresa (povinná volba, zda je shodná s adresou trvalého pobytu, nebo se liší; údaj se nabízí k převzetí i z/do Osobního dotazníku a promítá se i do PDF).
- **Osobní dotazník** – Rodné číslo je nově povinné s možností zaškrtnout „Nemám přidělené české rodné číslo"; Titul před jménem, Titul za jménem a Vědecká hodnost jsou nově povinné s možností zaškrtnout „Nemám…", stejně jako u Dotazníku pro vedení mzdové agendy.
- **Nový bod agendy výstupního listu „e-spis – kontrola předání dokumentů"** u vedoucího oddělení spisové služby, vedle stávajícího „závazky vůči centrální spisovně".
- **Nová varianta předání agendy „option1b" v sekci C výstupního listu** (vlastní cíl/pozice/odbor/oddělení) vedle stávajících možností.
- **Možnost skrýt navržené výchozí podepisující u výstupního listu.**
- **Seznam nástupů nově ukazuje i stav odeslání žádosti o lékařskou prohlídku a nástupních informací.**
- **Historie nástupu/dokumentu jde nově filtrovat podle konkrétního pole**, ne jen zobrazit celá.

### Opravy

- **Interní zobrazení dotazníků (Osobní dotazník, Dotazník pro vedení mzdové agendy, Čestné prohlášení) už nezobrazuje jméno, pozici a odbor zaměstnance dvakrát** – dřív se tyto údaje ukázaly jednou v rámečku nad formulářem a znovu uvnitř formuláře; teď zůstávají jen uvnitř formuláře.
- **V interní aplikaci se pod tlačítkem „Zavřít dokument" už nezobrazuje prázdná orámovaná sekce bez obsahu** – mohla se objevit u dokumentu, který byl dříve upravený, ale zrovna se znovu edituje; sekce se teď zobrazí jen tehdy, když má opravdu co ukázat.
- **Starší, už dříve vyplněné dotazníky se po otevření k úpravě nerozbijí kvůli nově přidaným povinným polím** (doručovací adresa, tituly, rodné číslo) – appka jim doplní rozumné výchozí hodnoty, takže uložení projde beze změny původního obsahu.
- **Přiřazení nové osoby do sekce C a propojení se sekcí/rolí vedoucího se už vždy správně uloží a odešle pozvánku** – opraveny tři na sebe navazující chyby (hodnoty z formuláře „Vyměnit" se ztrácely před potvrzením, nově přiřazená osoba se nezaškrtla k odeslání, a stejná osoba jako vedoucí nešla sekci C přiřadit jako samostatně potvrzovanou roli).
- **Postranní menu, mobilní menu, uživatelské menu a vyhledávání už respektují rozpracovaný výstupní list** – kliknutí na odkaz v nich se dřív nezeptalo na neuložené změny, protože nejde o klasickou navigaci s potvrzením; teď se ptají stejně jako ostatní odchody ze stránky.
- **Výstupní list se nově vejde i na menší notebooky bez nutnosti scrollovat**, při zachování původního zobrazení na větších obrazovkách.
- **„Vaše agenda k podpisu" u vedoucího odboru nově správně zahrnuje i předávací protokol (sekce A)**, ne jen podpis v patičce.
- **Dialog „neuložené změny" u veřejného vyhodnocení zkušební doby se dřív vůbec nezobrazil** – teď je zapojený.
- **Chyba při ukládání vyhodnocení zkušební doby (interně i veřejně) už neohlásí úspěch.**
- **Sjednocené deep-linky** v e-mailech o obnovení smazaného záznamu (`?highlight=id` místo `/id`).
- **Synchronizovaný horní posuvník u širokých tabulek** (nástupy, odchody, zaměstnanecké změny).
- **Oprava popisku typu změny ve statistikách** – filtrování/rozpad podle typu změny dřív zobrazoval syrovou hodnotu (např. „MATERNITY_LEAVE"), teď správný český popisek.
- **Oprava kalendářové přílohy (.ics) u reportů zaměstnaneckých změn** – dřív se nástupy/odchody počítaly dvakrát (plánované i už proběhlé zvlášť).
- **Oprava dohledání vedoucího odboru v systemizaci** – pokud byl bezprostřední nadřízený ve skutečnosti vedoucí pododdělení (např. spisové služby), appka ho mylně brala jako vedoucího celého odboru.
- **Už dříve podepsané/odeslané výstupní listy se nerozpadnou kvůli nově přidaným řádkům/polím** – zobrazí se v původní, historické podobě.

### Vzhled

- **Tlačítka „Podepsat veškerou svoji agendu" a „…v zástupu" u sekce A výstupního listu** přejmenována a sjednocena do stejného stylu (bílé pozadí, zelené orámování).
- **Tlačítko „Zrušit podpis všech" má nově červený text.**
- **Dotazník pro vedení mzdové agendy a Osobní dotazník** – Titul před/za jménem vedle sebe, Vědecká hodnost/Akademické hodnosti samostatně pod nimi; Datum narození a Rodné číslo na celou šířku.
- **Hlavička veřejného výstupního listu** sloučila dříve duplicitní upozornění do jednoho přehledu „Vaše agenda k podpisu", rozděleného podle role (zaměstnanec / vedoucí / sekce B / sekce C).

## 0.18.6 – 2026-11-30

### Opravy

- **Číslo u tlačítka „Odeslat a uložit" už nepočítá originál dvakrát, pokud se originál a jeho výchozí zástupce potvrzují poprvé najednou** – appka při tomto souběhu posílá originálovi jen jeden e-mail (jeho vlastní pozvánku, do které se jen navíc vepíše info o zástupci), samostatné oznámení se posílá jen originálům, kteří už byli pozváni dřív a zástupce se jim doplňuje později; číslo u tlačítka to teď počítá přesně stejně, kolik e-mailů se skutečně odešle.
- **Dokončovací e-mail s finálním PDF nově chodí i odpovědné osobě za sekci C, pokud se liší od vedoucího odboru** – dřív appka u tohoto e-mailu počítala jen s vedoucím (a jeho zástupem), takže pokud byla sekce C předána jiné konkrétní osobě, tato osoba finální PDF nedostala.
- **Pozvánka originálovi, který má zároveň dva (nebo víc) nově přidávané zástupce, už v e-mailu nezmíní jen jednoho z nich** – appka si interně pamatovala jen posledního zástupce u stejné osoby, takže e-mail originálovi občas vypsal jen jednoho, i když appka poslala pozvánky oběma; nově appka vypíše všechny zástupce jako „Zástupce 1", „Zástupce 2" atd.
- **E-maily komunikující zastoupení už nepoužívají matoucí tvar „nastaven(a)" u jména druhého zástupce** – přeformulováno bez nutnosti rozlišovat rod („Zastoupení za X je nastaveno i pro: Y").
- **Dokončovací e-mail s finálním PDF nově správně čte i proměnnou prostředí HR_NOTIFICATION_EMAILS** (dřív četl jen HR_EMAILS, nekonzistentně s ostatními připomínkami v appce, které obě proměnné už sčítaly) a pro mzdovou účtárnu nově primárně použije PAYROLL_NOTIFICATION_EMAILS, pokud je vyplněná (jinak appka jako dřív spočítá potvrzené osoby u řádku sociálního fondu). Sečtení dvou proměnných prostředí nikomu nezdvojí e-mail – adresy se vždy sloučí do jedné množiny bez duplicit.
- **Karty kontaktů (KITT6, spisovka) v okně „Seznam a správa osob k podpisu" už nejsou téměř nerozeznatelné od barevného pozadí své sekce** – měly jen slabě průhledné pozadí, které se na jantarovém pozadí sekce ztrácelo; nově mají vlastní plné pozadí karty.
- **Checkbox, tlačítka „Odebrat", „Zrušit zástup"/„Zrušit zastupování" a výběrová tlačítka v okně „Seznam a správa osob k podpisu" už nejsou v dark módu nečitelně bílé** – několik míst mělo barvu napevno zapsanou bez ohledu na motiv (checkbox, tlačítka zrušení zástupu, aktivní stav výběrových tlačítek); opraveno na barvy podle aktuálního motivu, „Zrušit zástup"/„Zrušit zastupování" a „Zrušit výběr" jsou navíc nově červenavé, aby bylo na první pohled vidět, že jde o zrušení.
- **Tlačítko „Vybrat vše" se už netváří aktivní („Zrušit výběr") současně s jiným výběrovým tlačítkem** – dřív se aktivní stav počítal i podle toho, že je náhodou vybráno úplně vše, i když byl aktivní jiný režim výběru; teď je aktivní vždy jen jedno tlačítko podle skutečně zvoleného režimu.
- **Formulář „Zastoupit" se už neotevírá vmáčknutý do karty té osoby, ale jako vlastní blok ve stejné ploše, kam se řadí ostatní karty dané sekce.**
- **Odebrání dosud nepotvrzené karty (osoby i jejího zástupce) je nově okamžité, bez mezikroku „Bude odebráno"** – u nepotvrzených osob appka ještě nic neodeslala, takže odebrání nemá smysl zdržovat; sekce navíc po odebrání zůstane prázdná a nenabídne znovu automaticky stejnou přednastavenou osobu, dokud tam HR sama někoho nepřidá.
- **Pozadí za celým výstupním listem a vyhodnocením zkušební doby (včetně veřejných verzí), tlačítko „Zpět", karta „A. Vyrovnání závazků…" a několik dalších boxů uvnitř výstupního listu a v okně správy osob už v dark módu nezůstávají svítivě bílé** – doplněny chybějící tmavé varianty barev; u tlačítka „Zpět" šlo navíc o skutečnou chybu ve skládání barev (vlastní barva se neprosadila proti výchozí, takže se v dark módu ukázala bílá).
- **Kalendářová příloha (.ics) v e-mailu „Přehled personálních změn" (nástupy/odchody i zaměstnanecké změny) už nenabízí v e-mailovém klientovi (např. Gmail) jen jeden první nástup/odchod jako hlavní navrhovanou událost** – appka nově pro každé datum v reportu vytvoří jednu souhrnnou událost se součty za ten den (např. „Personální změny – 2 nástupy, 1 odchod"); jednotlivé odkazy „Přidat do kalendáře" u každého jména v tabulce e-mailu zůstávají beze změny.

### Vzhled

- **Kontakt KITT6 (sekce C) a Kontakty spisové služby mají v okně „Seznam a správa osob k podpisu" vlastní barvu odlišnou od sekce B a sekce C**, aby bylo na první pohled vidět, že nejde o podepisující, ale jen o kontakt pro informaci (finální PDF po dokončení).
- Karty v okně „Seznam a správa osob k podpisu" se nově řadí vždy stejně široké (polovina šířky okna), první karta vpravo, další karty (zástupy, nově přidané osoby) se řadí odprava doleva a mají vždy stejnou výšku jako karta vedle sebe.

### Nové

- **Dotazník pro účely mzdové agendy** – doplněna pole Titul před jménem, Titul za jménem a Akademické hodnosti (dřív ve formuláři vůbec nebyla k vyplnění, přestože existovala v datech), nově povinná s možností zaškrtnout „Nemám titul před/za jménem" / „Nemám akademické hodnosti", pokud se skutečně nevztahují. Rodné číslo zůstává povinné, s možností zaškrtnout „Jsem cizinec, nemám přidělené české rodné číslo" pro ty, kdo žádné nemají.

## 0.18.5 – 2026-11-30

### Opravy

- **Počet u tlačítka „Odeslat a uložit" nově zahrnuje i e-mail, který se při přidání zástupu navíc odešle původní osobě** – dřív se u tlačítka počítal jen počet nových pozvánek (např. „odeslat 1" u jednoho nového zástupce), i když appka ve skutečnosti odešle dva e-maily (pozvánku zástupci i oznámení původní osobě, že má zástupce) – stejně jako to číslo u odebrání už dřív správně počítalo obě strany.

## 0.18.4 – 2026-11-27

### Opravy

- **Funkce a odbor/oddělení u zástupce i zastupované osoby se už při uložení v okně „Seznam a správa osob k podpisu" nikam neztratí** – skutečná příčina všech dosavadních hlášení o chybějících údajích „—": appka při KAŽDÉM uložení (tlačítko „Odeslat a uložit") posílala na server kartu bez polí Funkce a Odbor/oddělení, takže se v databázi vždy přepsaly na prázdno, i když byly čerstvě vyplněné. Pozvánka odeslaná ve stejné chvíli správné údaje ještě měla (z rozpracovaného formuláře), ale jakmile appka později (např. při zrušení zástupu) načetla uložená data znovu, byla už nenávratně prázdná. Teď se obě pole vždy správně uloží a zůstanou dostupná pro všechny navazující e-maily.
- **Oznámení o přiřazení zástupu vedoucího odboru nově vždy uvede, že jde o roli vedoucího** – v obou směrech: text k původní osobě ("…jste evidováni jako pověřená osoba - vedoucí odboru, Personální oddělení…") i text k zástupci ("Byli jste pozváni k podpisu v zástupu za vedoucího odboru:").

## 0.18.3 – 2026-11-27

### Opravy

- **Oznámení o zrušení zastoupení zástupci ("Agenda, kterou jste dříve měli ověřit a podepsat") i oznámení o odebrání přístupu nově vždy vypíší funkci a odbor osoby, za kterou se podepisovalo** – dřív appka u tří konkrétních míst (hlavní seznam a správa osob, cílené odebrání zastoupení přímo tlačítkem Zastoupit) funkci a odbor vůbec nepřeposílala do e-mailu, takže zůstaly natrvalo „—", i když appka je jinde (karta, dohledání podle role) správně měla k dispozici.
- **Pozvánka i oznámení o přiřazení/zrušení zastoupení nově vždy vypíší kompletní agendu, za kterou se zastupuje** (podpis v hlavičce, předávací protokol i sekce C u vedoucího), **ne jen to, co zrovna ještě nebylo podepsané** – dřív appka u zastoupení použila stejný filtr jako u aktivní připomínky (jen nepodepsané položky), takže pokud byla část agendy už dřív podepsána (byť třeba jinou osobou), pozvánka/oznámení ukázalo jen zbytek, ne celou agendu, za kterou zástupce odpovídá/odpovídal – platí pro zástupce i pro původní osobu (vedoucího), komu/za koho se zastupuje. Agenda u vlastní (ne zastoupené) role zůstává správně filtrovaná jen na nepodepsané položky.
- **Přidání zástupu propojeného mezi vedoucím a sekcí C (dva uložené záznamy u téže osoby) už nepošle původní osobě (vedoucímu) dvě oznámení o přiřazení zástupu místo jednoho** – stejná příčina jako u duplicitního odebrání (zbytečné samostatné volání pro každý ze dvou záznamů); nově appka odešle oznámení jen jednou na kombinaci (původní osoba, zástupce).
- **Jméno zastupované osoby v tabulce "Zastupujete za" už nebude obsahovat navíc připojený popisek agendy** (např. „Jméno Příjmení — Vedoucí odboru" místo jen „Jméno Příjmení") – dřív appka při sestavování pozvánky v zastoupení přednostně použila interní popisek karty zástupce (jméno + agenda, určený jen pro zobrazení v okně Seznam a správa osob), než skutečné čisté jméno zastupované osoby.
- **Zrušení zástupu propojeného mezi vedoucím a sekcí C (dva uložené záznamy u téže osoby) už nepošle tři e-maily místo jednoho zástupci i původní osobě** – appka dřív po uložení v hlavním okně ještě jednou (zbytečně) kontaktovala samostatné API pro každý z obou záznamů, i když stejné uložení už samo o sobě oba e-maily jednou odeslalo; tahle duplicitní cesta se teď úplně odstranila, appka při odebrání zástupu posílá jen tolik e-mailů, kolik má smysl (jeden zástupci, jeden původní osobě).
- **Potvrzení otázky „Použít i pro druhou sekci?" při přidávání zástupu přímo z karty vedoucího/sekce C nově skutečně přidá i tu druhou vazbu se správným jménem, e-mailem, funkcí a odborem** – dřív appka při kliknutí „Ano" už měla vymazané zadané údaje zástupce (vyprázdnily se hned po potvrzení první role), takže druhé přidání buď tiše selhalo, nebo mohlo vzniknout s chybějícími údaji.
- **Oznámení o přiřazení/zrušení zástupu vedoucího odboru nově vždy na začátku (ještě před zmínkou o zástupci) ukáže srozumitelný přehled, co role vedoucího obnáší** ("Jako vedoucí odboru potvrzujete a podepisujete tyto sekce: …") – dřív appka tenhle přehled schovala, jakmile měla k dispozici i podrobný (dynamický) výčet agendy, takže se ukázal jen samotný zástupce bez jakéhokoli úvodu, co se vlastně předává/zastupuje.
- **Dohledání role zastoupení (vedoucí/sekce B/sekce C) nově rozezná i zastoupení vytvořené přímo na kartě sekce B nebo sekce C** – dřív appka u tohoto dohledání (použitého pro agendu i pro funkci/odbor v oznámeních) uměla rozeznat jen zastoupení za vedoucího; zastoupení založené přímo na kartě sekce B/C (např. přes dotaz „Provést i v druhé sekci?") appka nerozeznala a spadlo do obecného/nesprávného výpočtu agendy.

## 0.18.2 – 2026-11-27

### Opravy

- **Zástup přidaný tlačítkem „Zastoupit" u již potvrzené karty (vedoucí, sekce B, sekce C i ostatní podepisující) se nově vždy správně zaškrtne k odeslání** – dřív appka nově přidaný zástup interně nezaškrtla kvůli neshodě identifikátoru, takže se zástup v okně objevil se štítkem „nepotvrzeno", ale nešel ani ručně vybrat, ani se nezobrazilo tlačítko „Odeslat a uložit", které by pozvánku zástupci a informační e-mail původní osobě skutečně odeslalo.
- **Zástup u karty vedoucího, sekce B a sekce C má nově vlastní zaškrtávátko** – stejně jako u ostatních podepisujících, lze zástup před odesláním i ručně vybrat nebo odznačit.
- **Odebrání karty nebo již potvrzeného zástupu, které teprve čeká na uložení, je nově v okně „Seznam a správa osob k podpisu" vizuálně zřetelné** (karta zčervená, badge „Bude odebráno") – dřív se odškrtnutí checkboxu před uložením nijak vizuálně neprojevilo.
- **Zrušení zástupu u vedoucího odboru nebo sekce C, pokud jde o stejnou osobu zastupující obě role, appka nově nabídne zrušit zároveň i u té druhé role** – dřív se o druhé roli appka nezeptala a zastoupení tam zůstalo aktivní, přestože u první role bylo zrušeno.
- **Pozvánka k podpisu (přímo i v zastoupení) nově správně pozná i roli „odpovědná osoba za sekci C"** a do e-mailu doplní odpovídající bod agendy („Sekce C – vyplnění způsobu předání agendy a podpis") – dřív appka tuto roli u pozvánek vůbec nerozeznala, takže u zastoupení za sekci C (pokud zároveň nešlo i o zastoupení za vedoucího) v e-mailu tento bod agendy chyběl.
- **Pozvánka v zastoupení za více různých osob zároveň (vícenásobné „alsoActingOnBehalfOf") nově správně pozná u každé zastupované osoby, zda jde o vedoucího, sekci B nebo sekci C** – dřív appka tuto informaci u dalších zastupovaných osob v rámci jedné pozvánky nedopočítala, takže jejich bod agendy v e-mailu chyběl.
- **V dev/testovacím prostředí appka nově místo reálných e-mailů KITT6 a oddělení spisové služby používá testovací adresu** – aby testování výstupních listů omylem neodeslalo pozvánku nebo informační e-mail skutečným lidem; v produkci se nic nemění.
- **Informační e-mail o přiřazení zástupu, který odchází osobě již dříve pozvané/potvrzené k podpisu, se nově netváří jako nová „Pozvánka k podpisu"** – dřív appka v předmětu i nadpisu e-mailu použila stejnou formulaci jako u první pozvánky, i když šlo čistě o oznámení, že agendu nově pokryje i zástupce; nově je to výhradně „Oznámení o přiřazení zástupu k vaší agendě". Pokud se jedná skutečně o první pozvánku té osobě zároveň s informací o zástupu, formulace zůstává kombinovaná jako dřív.
- **Funkce a odbor zástupce v tomto oznámení původní osobě se nově vyplní správně i hned při prvním přiřazení zástupu tlačítkem „Zastoupit"** – dřív appka v e-mailu použila nedoplněné údaje uložené dříve u karty zástupce (pole zůstala prázdná – „—"), i když je HR do formuláře Zastoupit vyplnila; nově se do e-mailu i do uložené karty zástupce vždy propíší hodnoty aktuálně zadané ve formuláři.
- **Zástup přidaný tlačítkem „Zastoupit" u karty vedoucího, sekce B nebo sekce C se po odeslání pozvánky už znovu neoddělí od karty té role** – dřív appka po uložení ještě jednou (jen kvůli odeslání informačního e-mailu původní osobě) přepsala interní vazbu zástupu na jiný, neslučitelný formát, takže zástup zmizel z karty role a objevil se jako samostatný, osamocený záznam mimo běžnou agendu – stejná chyba hrozila i při zrušení takového zástupu. Platí i když jedna osoba zastupuje víc rolí zároveň (např. vedoucího i sekci C) – každá vazba teď zůstává u správné karty.
- **Zrušení zástupu u vedoucího odboru (přímo tlačítkem Zastoupit, ne jen přes hlavní seznam) nově v e-mailu zástupci i původní osobě vypíše kompletní agendu vedoucího** (podpis v hlavičce, předávací protokol i sekce C) – dřív appka u tohoto konkrétního odebrání vždy natvrdo počítala jen s obecnou agendou podle řádků karty a roli vedoucího (ani sekce C) nerozeznala, takže v e-mailu zůstal jen bod „Sekce C – vyplnění způsobu předání agendy a podpis".
- **Tlačítko „Zrušit zastoupení"/„Zrušit" u zástupu nově vždy vynikne na bílém pozadí s viditelným hoverem** – dřív splývalo s barevným pozadím karty (fialová/zelená) a nebylo na první pohled vidět, kde přesně kliknout.
- **Karta zástupu zobrazená přímo pod kartou role (vedoucí/sekce B/sekce C) nově zobrazuje i funkci a odbor zástupce** – dřív tam byly vidět jen jméno a e-mail, zatímco ostatní karty zástupů funkci a odbor už zobrazovaly.
- **„Přidat další osobu" nově vždy uloží i funkci a odbor/oddělení** – dřív appka funkci a odbor doplnila jen tehdy, když zůstalo pole Jméno prázdné (appka si ho dohledala sama podle e-mailu); pokud se jméno zadalo ručně nebo vybralo přes „Vybrat z EOS", funkce a odbor se nikam neuložily a zůstaly prázdné ve všech navazujících kartách i e-mailech. Formulář má nově i vlastní pole Funkce a Odbor/oddělení (needitovatelná při výběru z EOS se předvyplní automaticky).
- **Vedoucí odboru zadaný ručně (bez výběru z EOS) má nově i pole Funkce a Odbor/oddělení** – dřív appka u ručně vyplněného vedoucího umožnila zadat jen jméno a e-mail, takže funkce a odbor zůstaly natrvalo prázdné ve všech navazujících kartách i e-mailech („Zastupujete za … Funkce — Odbor/oddělení —"), pokud se vedoucí zrovna nenašel i podle jména v adresáři zaměstnanců.
- **Odebrání ještě nepozvané/nepotvrzené karty v okně „Seznam a správa osob k podpisu" už po kliknutí na Odebrat nezmizí okamžitě** – karta zůstane viditelná, zčervená s badgem „Bude odebráno" a skutečně se odstraní až po uložení; do té doby lze odebrání vrátit zpět tlačítkem „Vrátit zpět".
- **Sekce C po přiřazení jiné osobě než vedoucímu už skutečně "odpojí" původního vedoucího** – dřív appka v aplikaci po přihlášení (ne jen v e-mailu) nechala vedoucího i po přiřazení jiné osoby na sekci C stále schopného ji upravovat/podepisovat, a naopak v pozvánkách a připomínkách mu bod „Sekce C" v agendě zůstal navždy, i když už za ni odpovídal někdo jiný. Nově appka vždy pozná, zda sekce C ještě patří vedoucímu (výchozí stav) nebo byla předána jinam, a podle toho přesně rozdělí, kdo smí sekci C upravovat/podepsat a komu se co počítá do agendy v e-mailu – ve „Seznam a správa osob" to už správně ukazovalo, teď je to konzistentní i v aplikaci a ve všech typech e-mailů (pozvánka, zastoupení, cronová připomínka).
- **Odebrání (i navrácení) zástupu, který je kvůli propojení vedoucího se sekcí C uložen jako dva záznamy u téže osoby, už nepošle dva samostatné e-maily** – dřív appka v okně „Seznam a správa osob" i v přímém mazání/vracení přístupu posílala e-mail zástupci i původní osobě (vedoucímu) jednou PRO KAŽDÝ uložený záznam, takže stejná akce u jedné skutečné osoby/zastoupení poslala duplicitní e-maily. Nově appka nejdřív sečte všechny záznamy patřící stejnému e-mailu (resp. stejné zastupované osobě) a odešle jen jeden e-mail s kompletní sečtenou agendou.
- **Dohledání „komu patří zastoupení" (oznámení původní osobě) nově správně funguje i u zastoupení vytvořeného přímo na kartě role** (vedoucí/sekce B/sekce C), ne jen u staršího formátu uloženého podle e-mailu – dřív appka tento typ vazby vůbec nerozeznala, takže se oznámení o přiřazení/zrušení zástupu původní osobě v určitých případech neodeslalo vůbec.
- **Pozvánka zástupci vedoucího odboru se už nerozdělí na dva samostatné, neúplné záznamy agendy ve stejném e-mailu** – dřív appka slučovala zastoupené osoby v jedné pozvánce podle textu jména, takže drobný rozdíl ve formátu jména (např. s čárkou před titulem a bez ní) mezi vazbou „zastupuje vedoucího" a „zastupuje sekci C" appku zmátl a vypsal dvakrát tutéž osobu, pokaždé jen s částí agendy. Nově se stejná zastupovaná osoba pozná podle e-mailu (vedoucí/sekce B/sekce C), takže se agenda vždy sečte do jednoho úplného výpisu – a to i zpětně u dříve vytvořených zastoupení, protože bod „předávací protokol (sekce A)" u vedoucího teď appka pozná podle role, ne podle toho, jaké konkrétní řádky agendy byly u karty zástupce uloženy.

## 0.18.1 – 2026-11-26

### Opravy

- **Dokončovací e-mail zaměstnanci (s finálním PDF) nově obsahuje i přehled nesplněné agendy („Ne")**, pokud nějaká v listu zůstala – jen jako informace, co si případně ještě zkontrolovat a jaký je stav výstupního listu; stejný přehled už dřív chodil Personálnímu oddělení, vedoucímu a kontaktům spisové služby.
- **Zástup zadaný přímo tlačítkem „Zastoupit" na kartě vedoucího, sekce B nebo sekce C nově obsahuje v pozvánce kompletní informaci** (jméno, pozice, odbor a agenda osoby, za kterou zastupuje) a vedoucí/odpovědná osoba za sekci B/C o něm nově vždy dostane informační e-mail (stejně platí i při zrušení zástupu) – dřív appka u těchto tří rolí nedokázala dohledat, za koho se zastupuje, takže pozvánka zástupci odešla s prázdnou agendou a bez uvedení zastupované osoby, a informační e-mail původní osobě se vůbec neodeslal.
- **Jméno zaměstnance v seznamu a detailu zaměstnaneckých změn nově zobrazuje původní (starou) hodnotu**, ne tu novou – dřív appka při vyhledání osoby v EOS uložila aktuální jméno/příjmení i do hlavního pole záznamu, takže pokud EOS v tu chvíli už obsahoval přepsané (nové) jméno, zobrazilo se nahoře jako hlavní jméno jen nové příjmení, přestože šlo o záznam dokumentující právě tuto změnu. Nová hodnota zůstává viditelná vždy jen v porovnávací tabulce „Původní / Nová hodnota" (zeleně), stejná oprava platí i pro měsíční a kombinovaný report. Vyhledávání v seznamu změn podle jména už dříve správně hledalo v původní i nové hodnotě zároveň.

## 0.18.0 – 2026-11-12

### Nové funkce

- **Nová sekce „Kontakty spisová služba" v okně „Seznam a správa osob k podpisu"** – dvě předvyplněné karty (vedoucí oddělení spisové služby a jeho zástupce), které se potvrzují/upravují stejně jako ostatní karty. Po dokončení a podpisu celého výstupního listu jim appka automaticky odešle finální PDF (společně s Personálním oddělením a vedoucím odboru).
- **Dokončovací e-mail s finálním PDF nově chodí i vedoucímu odboru** (a jeho zástupu, pokud je nastaven), ne jen Personálnímu oddělení.
- **E-mail o nevyrovnané položce („Ne") nově chodí i odcházejícímu zaměstnanci**, ne jen Personálnímu oddělení.
- **Tlačítko „Uložit" je nově i na konci veřejného výstupního listu**, nejen v záhlaví – u delšího formuláře se tak nemusí scrollovat zpět nahoru.
- **Jednotná sada akcí u všech karet v „Seznam a správa osob k podpisu"** – Upravit, Zastoupit, Vyměnit a Odebrat (popelnička) jsou nově dostupné stejně u vedoucího, sekce B, sekce C, kontaktu KITT6 i kontaktů spisové služby (kromě odcházejícího zaměstnance, kde zůstává jen Upravit, a vedoucího, kterého nelze odebrat úplně). „Vyměnit" (zrušení přístupu původní osobě a pozvánka nové se stejnou agendou) se u skutečných podepisujících zobrazí až po potvrzení karty. Sekce B a sekce C mají nově místo „Obnovit výchozí"/„Propojit s vedoucím" popelničku (Odebrat), kontakt KITT6 a kontakty spisové služby mají nově i „Přidat další osobu".
- **Tlačítko „Vyměnit" se nově zobrazuje přímo pod kartou, kterou se týká** – dřív se formulář pro vyhledání nové osoby zobrazoval na jednom pevném místě dole v okně, bez ohledu na to, kterou kartu uživatel měnil.
- **Výměna osoby, přidání další osoby i zastoupení u vedoucího odboru a sekce C se nově vzájemně nabízí k propsání** – po potvrzení akce u jedné z těchto dvou rolí appka nabídne „Provést i v druhé sekci?" (ano/ne), takže se obě role můžou snadno sladit, nebo zůstat nezávislé podle potřeby.
- **Potvrzovací dialog při změně role uživatele v Administraci** – appka se nově vždy zeptá, než roli skutečně změní, aby nedošlo k omylu.
- **Přidání nového uživatele v Administraci nově umí vyhledat osobu přímo v EOS** (tlačítko „Vybrat z EOS") – jméno, příjmení a e-mail se předvyplní automaticky, nemusí se psát ručně.
- **Formuláře „Zastoupit" a „Vyměnit" v „Seznam a správa osob k podpisu" mají nově i pole Pozice a Odbor** pro novou/zastupující osobu, ne jen jméno a e-mail.
- **Karta odcházejícího zaměstnance v „Seznam a správa osob k podpisu" nově zobrazuje i funkci a odbor**, stejně jako ostatní karty (jméno, e-mail, funkce, odbor).
- **Zastoupení přidané přímo na kartě sekce C se nově chová obousměrně** – pokud sekce C aktuálně zrcadlí vedoucího (nebyla jí přiřazena jiná konkrétní osoba), zastoupení získá stejná práva jako zastoupení vedoucího (hlavička, sekce A i C); pokud je sekce C rozpojená od vedoucího, zastoupení platí jen pro sekci C. „Přidat další osobu" u sekce C zůstává vždy jen na sekci C, bez ohledu na to, jestli je zrovna propojená s vedoucím.
- **Tlačítko „Uložit" je nově jen jednou, zcela na konci formuláře** (v interní appce i veřejné verzi) – mimo kartu výstupního listu, ne v rámci sekce C. Zezelená, když jsou v formuláři neuložené změny, jinak zůstává (průsvitně) neaktivní. V interní appce zmizelo duplicitní tlačítko „Uložit" pod formulářem, které se zobrazovalo navíc ke stejnému tlačítku nad ním.

### Opravy

- **Vedoucí odboru a odpovědná osoba za sekci B se už nepletou** – appka dřív vedoucímu automaticky přiřazovala i agendu/práva sekce B, i když byla sekce B potvrzená na úplně jinou osobu (bannery, zvýraznění i přístup k vyplnění sekce B se dřív chybně zobrazovaly i vedoucímu).
- **Zástup (zastoupení) nastavený přímo na kartě vedoucího, sekce B nebo sekce C se nově vždy správně pozná** – jak ve veřejném výstupním listu (přístup k hlavičce, sekci B, sekci C), tak v pozvánce k podpisu (sečtená agenda) a v cronových připomínkách. Dřív appka tyto zástupy u těchto tří rolí nerozpoznala, pokud karta v „Seznam a správa osob" získala vlastní stabilní id (což je dnes běžné) – zástup tak ve veřejné verzi i v e-mailech vypadal, jako by neměl žádnou agendu.
- **Pozvánka pro zástup vedoucího nebo sekce B nově vypisuje skutečnou agendu** (podpis v hlavičce, sekce C) – dřív byla u této pozvánky agenda vždy prázdná.
- **Rušení vlastního podpisu nově funguje vždy**, bez ohledu na to, jestli je podepsaný řádek/pole právě přiřazené k přihlášenému uživateli – cizí podpisy nadále nelze zrušit (to zůstává jen pro HR/PO v appce). Před zrušením se appka nově vždy zeptá na potvrzení.
- **Sekce C ve veřejném výstupním listu nově ukazuje odznak „Vaše pole"/„Zástup – vaše pole"** stejně jako pole vedoucího v hlavičce.
- **Oprava úniku dat ve veřejném výstupním listu** – kdokoliv přihlášený s `@praha6.cz`/`@kitt6.cz` e-mailem a znalostí odkazu mohl dřív vidět celý obsah výstupního listu (jména, agendu, podpisy), i když nebyl v seznamu pozvaných – appka to jen schovávala varováním, ale data už byla v prohlížeči. Appka nově ověří, že je přihlášený buď odcházející zaměstnanec, nebo aktivní příjemce k podpisu, ještě než jakákoli data pošle do prohlížeče – pokud ne, zobrazí se jen hláška „Nemáte přístup", žádný obsah.
- **Oprava posuvníku v postranním panelu, který se objevoval při najetí myší** i bez ohledu na to, jestli je co scrollovat (šlo o výchozí chování použité knihovny) – postranní panel nově používá běžné scrollování se schovaným posuvníkem.
- **Oprava vyhledávání vedoucího odboru** – appka nově nejdřív zkouší přímého nadřízeného z EOS (reálná organizační struktura), systemizační odhad (vedoucí odboru podle shody odboru) používá jen jako záložní řešení, když EOS nic nevrátí. Dřív appka vždy použila systemizační odhad, i když neodpovídal skutečné organizační struktuře.
- **Funkce a odbor u vedoucího se nově dohledají podle shody jména**, a až druhotně podle e-mailu – dřív appka funkci/odbor zobrazila jen při shodě e-mailu s nalezeným nadřízeným, takže při zadání jiného e-mailu u stejné osoby (jiný tvar/alias e-mailu) pole zůstala prázdná, i když šlo o stejného vedoucího.
- **Role uživatele se nově ověřuje z databáze při každém načtení stránky, ne jen při přihlášení** – po změně role (např. v Administraci) se změna projeví okamžitě, bez nutnosti se znovu odhlásit a přihlásit.
- **Oprava tvrdého načtení celé stránky po potvrzení skutečného data nástupu** – appka po uložení zbytečně znovu načetla celou stránku (ztráta pozice na stránce a rozbalených položek), místo aby jen tiše aktualizovala data.
- **Administrace uživatelů: tabulka uživatelů je nově responzivnější** (minimální šířka + lépe rozložené sloupce) – na menších noteboocích se už tlačítko „Odebrat" ani název role nezkracují/nemizí, tabulka se místo toho horizontálně scrolluje.
- **Dělící čára postranního panelu nyní vždy sahá až na konec stránky**, i u delšího obsahu (dřív na některých stránkách skončila uprostřed a vypadalo to rozbitě), a už se u ní nezobrazuje zbytečný posuvník.
- **Světlý/tmavý režim appky se při prvním přihlášení nově řídí podle systémového nastavení prohlížeče/počítače**, místo aby byl vždy nastaven na světlý. Jakmile si uživatel režim sám vybere, appka si jeho volbu dál pamatuje (beze změny).

## 0.17.2 – 2026-11-12

### Opravy

- **Karty v „Seznam a správa osob k podpisu" se už nikdy tiše neslučují jen proto, že mají stejný e-mail** – dřív se stávalo (hlavně u výchozího návrhu seznamu), že úprava e-mailu nebo jména na jedné kartě přepsala jméno či agendu jiné, nesouvisející karty se stejným e-mailem (typicky vedoucí odboru a zároveň statický signatář za stejný odbor). Každá karta má nově vlastní, trvalé id nezávislé na e-mailu po celou dobu práce s oknem, ne jen po uložení.
- **Pozvánka k podpisu nově správně sečte agendu i tehdy, když stejný e-mail patří dvěma kartám BEZ zastoupení** (např. vedoucí odboru a zároveň samostatný signatář) – dřív se odeslala pozvánka jen s agendou z jedné z nich, druhá skončila chybně nahlášená jako neodeslaná, i když se o její odeslání appka vůbec nepokusila.
- **Úprava e-mailu u karty zaměstnance nebo vedoucího odboru se už neuloží jako nová karta „mimo běžnou agendu" a nemaže zaškrtnutí** – appka tyto dvě karty nově rozpoznává podle jejich trvalé identity, ne podle právě napsaného e-mailu.
- **Sekce C (předání agendy) se dál automaticky propisuje podle vedoucího odboru**, dokud se jí skutečně nepřiřadí jiná konkrétní osoba (jméno i e-mail se liší od vedoucího) – dřív se při jakémkoli uložení (i nesouvisejícím se sekcí C) „zamrzla" na aktuální hodnotu a přestala sledovat pozdější úpravy jména/e-mailu u vedoucího. Pokud se sekci C i vedoucímu nastaví zpátky stejná osoba, propojení se samo obnoví; teprve skutečná výměna na jedné z karet je od té chvíle nezávislá na druhé. Díky tomu platí i pro zastoupení – zástup nastavený u vedoucího odboru automaticky funguje i pro sekci C, dokud v ní není nastavena jiná konkrétní osoba.
- **Oprava appky, která po úspěšně odeslaném a uloženém e-mailu zaměstnance dál hlásila neuložené změny** – oprava e-mailu zaměstnance se správně propsala do záznamu odchodu, ale okno o tom nevědělo a zbytečně vyzývalo k dalšímu uložení.
- **Číslo v tlačítku „Odeslat a uložit (X)" nově ukazuje reálný počet e-mailových adres, kterým se pozvánka pošle**, ne počet karet – víc karet se stejným e-mailem jde jako jedna sečtená pozvánka.
- **E-mail odcházejícího zaměstnance appka nově nedovolí přiřadit žádné jiné kartě, agendě ani zastoupení** – zaměstnanec smí podepsat jen svůj vlastní podpis v hlavičce.
- **Karta, u které se odeslání pozvánky nepodaří, se už neztrácí beze stopy** – zůstane v seznamu jako nepotvrzená se zadaným jménem/e-mailem, místo aby po zavření a znovuotevření okna zmizela.

## 0.17.1 – 2026-11-06

### Opravy

- **Sečtení agendy podle e-mailu nyní platí i pro úplně první pozvánku k podpisu, ne jen pro cronové připomínky** – appka před odesláním pozvánky (tlačítka "Odeslat k podpisu", "Odeslat vybraným", "Odeslat všem") nově sama dohledá všechny aktivní karty se stejným e-mailem v "Seznam a správa osob k podpisu" (i ty nově přidávané ve stejném odeslání) a odešle jen JEDEN e-mail se sečtenou agendou ze všech jich – stejný princip jako u cronových připomínek. Řeší i případ, kdy jeden zástup kryje víc různých lidí zároveň (e-mail bez vlastní přímé role) – dřív appka v tomto případě poslala 2 samostatné e-maily o zastoupení místo jednoho.
- **"Ostatní podepisující" s vlastní, ručně přiřazenou agendou dostanou v pozvánce správný výčet "Vaše agenda"** – dřív appka u pozvánky vycházela jen ze statického seznamu známých signatářů (SNEO, Odbor služeb, …), takže ručně doplněný člověk s vlastními řádky dostal pozvánku bez jakéhokoli výpisu agendy.
- **Oprava chybně nahlášeného "Nepřiřazeno" u role, která má stejný e-mail jako vedoucí odboru** (typicky vedoucí Personálního oddělení, pokud zrovna odchází někdo z jejich vlastního odboru) – appka při prvním návrhu seznamu osob dřív u shody e-mailu tiše zahodila jednu ze dvou rolí (nechala jen tu první), teď se jejich agenda sečte.
- **Oprava zaškrtnutí u karty zaměstnance, vedoucího, sekce B a sekce C** – checkbox u těchto karet se dřív počítal jinak než samotný výběr, takže i reálně vybraná karta vypadala jako nezaškrtnutá.
- **Dohledání funkce a odboru nově probíhá i pro kartu vedoucího hned při otevření okna "Seznam a správa osob"** (dřív se zkoušelo jen při uložení jeho karty) – stejně jako appka už dřív dohledávala funkci/odbor u ostatních karet.
- **Oprava umístění zastoupení vytvořeného na kartě vedoucího, sekce B nebo sekce C** – pokud má role stejný e-mail jako jiná role (např. sekce C ve výchozím stavu = vedoucí odboru), zastoupení se dřív omylem zobrazilo jinde (v "Přidaní mimo běžnou agendu" namísto pod kartou, kde bylo vytvořené). Každá z těchto rolí má teď vlastní identitu nezávislou na e-mailu.

## 0.17.0 – 2026-11-05

### Nové funkce

- **Dynamické jméno u agendy sekce A podle toho, kdo je aktuálně potvrzený k podpisu** – pokud se u konkrétní agendy (řádku) ve "Seznam a správa osob k podpisu" potvrdí a odešle jiná osoba, než je výchozí statický návrh, propíše se její jméno automaticky i do tabulky v appce i do generovaného PDF – řeší se jen jméno, e-mail se nikde nezobrazuje. Pokud se shoda osoby liší jen částečně (některé řádky skupiny mají jinou osobu než ostatní), appka pro jistotu zobrazí výchozí statické jméno, než aby ukázala neúplnou/nejednoznačnou informaci.
- **Zvýraznění vlastní agendy vs. agendy v zastoupení** – u řádků sekce A i u polí v hlavičce (vedoucí odboru, odpovědná osoba za sekci B) appka nově automaticky pozná a barevně odliší, jestli je agenda přiřazená přímo (zelený odznak "Vaše agenda" / "Vaše pole"), nebo jen jako zastoupení za někoho jiného (fialový odznak "V zastoupení za {jméno}" / "Zástup – vaše pole").
- **Sloupec "Akce" v tabulce sekce A je nyní "přilepený" k pravému okraji** (sticky) – tlačítka Podepsat/Podepsat v zástupu zůstanou vždy celá vidět i při horizontálním scrollu tabulky (např. když rozbalený postranní panel zmenší dostupnou šířku na notebooku); text tlačítek se už nezkracuje, ale zalomí na víc řádků, pokud se nevejde.
- **Hromadné podepsání vlastní agendy v sekci A** (pokud má přihlášený přiřazeno víc než 1 řádek) – nová souhrnná lišta nad tabulkou s počtem podepsaných/nepodepsaných a tlačítky "Podepsat všechny své řádky", "Podepsat všechny v zastoupení" a "Zrušit podpis všech", místo podepisování po jednom.
- **HR e-mail při zamčení nekompletního výstupního listu nově obsahuje přesný seznam nesplněné agendy** (odpověď „Ne" – co, kdo a kdy podepsal, poznámka, dodatečně vyřízeno), ne jen obecné upozornění.
- **Název PDF souboru výstupního listu nově obsahuje jméno zaměstnance** (`Vystupni-list-Jmeno-Prijmeni.pdf`) místo pouhého čísla záznamu – platí i pro přímé stažení/náhled PDF, stejně jako už dřív platilo pro e-mailové přílohy.

### Opravy

- **Oprava chybného slučování karet osob se stejným e-mailem v "Seznam a správa osob k podpisu"** – appka dřív rozlišovala karty (agendové řádky) jen podle e-mailu, takže když se e-mail u jedné karty upravil na hodnotu, kterou už měla jiná, nesouvisející karta, appka je tiše sloučila do jednoho záznamu a ztratilo se jméno/agenda jedné z nich. Každá karta má teď vlastní, na e-mailu nezávislé `id` – úprava karty (včetně e-mailu) se vztahuje vždy jen na ni, i když má teď stejný e-mail jako jiná karta. E-mail dál slouží jen k ověření přístupu po přihlášení a k sečtení veškeré agendy do jedné pozvánky/připomínky – to nadále funguje stejně jako dřív.
- **Cílené cronové připomínky k podpisu nyní sčítají nepodepsanou agendu podle e-mailu** – pokud je jeden e-mail přiřazen k více agendovým řádkům/rolím, dřív hrozilo, že druhá role žádnou vlastní připomínku nedostane (nesprávně se vyhodnotila jako "už odesláno"). Teď se u každého e-mailu pošle jedna připomínka se sečtenou nepodepsanou agendou ze všech jeho rolí; co už bylo podepsáno, se do ní nezahrne.
- **Oprava tří různých definic "kdo je oprávněný podepisující"** – PDF generátor dřív navíc vyžadoval `invitedAt`, zatímco zobrazení v appce a veřejné podepisování ne, takže se stávalo, že člověk měl přístup k podpisu, ale PDF si nemohl stáhnout ("Nemáte přístup k PDF"). Sjednoceno na jednu definici (aktivní, nezrušený e-mail v seznamu) používanou na všech třech místech.
- **Oprava mazání `rowKeys`/pozice/odboru při znovu-odeslání pozvánky** – server dřív při uložení/znovu-pozvání existujícího příjemce celý jeho záznam přepsal "holým" objektem bez uložené agendy, takže o ni mohl přijít. Sloučení je nyní po jednotlivých polích – chybějící pole v novém zápisu se doplní z toho stávajícího, ne přepíší prázdnem.
- **Jedna pozvánka místo samostatné zprávy o "přidání nové agendy"** – pokud se u už pozvané osoby změní rozsah agendy, appka jí znovu pošle stejnou pozvánku s aktuálním výčtem veškeré agendy, místo samostatné zprávy "Nově vám byla přidána agenda k podpisu".
- **E-mail zaměstnanci o dokončení výstupního listu už neobsahuje zmínku, že by nemusel dostat zápočtový list, ani souhrn nesplněné agendy** – text je teď vždy stejný (info, že je výstupní list podepsaný a ať se dostaví na Personální oddělení), nově navíc s přiloženým PDF výstupního listu (stejně jako e-mail pro HR).
- **Oprava zalamování "SNEO, a.s." a dalších textů v PDF** – nepřerušitelná mezera (` `) se při čištění textu v generátoru PDF omylem převáděla na běžnou mezeru, takže se název přesto rozděloval na dva řádky.
- **Jakkoli dlouhé jedno "slovo" (bez mezer) v PDF se už nemůže vykreslit mimo šířku svého sloupce** – `wrapText` ho nově v nouzi rozdělí po znacích, takže text nepřeteče do sousedního sloupce (typicky dlouhá poznámka bez mezer).
- **Vycentrování obsahu v řádcích tabulky A v PDF** – závazek, poznámka i podpis se nově centrují podle vlastní výšky obsahu v rámci (dynamicky vysokého) řádku, s pevnou minimální rezervou nahoře/dole, takže podpis už nepůsobí nalepený na okraj buňky.
- **Oprava nekonzistentního tučného písma v Organizace sloupci PDF** – sekundární řádky odboru/funkce (např. "Odbor služeb") byly omylem rozpoznány jako jméno osoby jen kvůli tomu, že klíčové slovo nebylo na začátku řádku (např. "Ekonomický odbor"), takže se zobrazovaly tučně a mohly se do nich i omylem propsat dynamická jména. Teď je tučně vždy jen skutečné jméno osoby.
- **Sekce B v PDF navazuje hned pod tabulkou sekce A na stejné stránce, pokud se vejde** – dřív vždy skočila na novou stránku, i když zbylo dost místa.
- **Řádek Právního odboru v PDF se nevykresluje, pokud se nepodepisuje** (střet zájmů nebyl potvrzen jako "Ano").
- **Sekce A v PDF zarovnána se stejnou levou/pravou hranicí jako hlavička** šablony (dřív posunuta o několik bodů víc vpravo).
- **Oprava podbarvení a hover efektu řádků v appce, které nepokrývaly sloupec Akce** – kvůli "přilepenému" sloupci Akce měl tento sloupec vlastní neprůhledé pozadí, které překrývalo jak barevné odlišení řádku (červená/oranžová/zelená), tak hover při najetí myší. Teď se stejná barva/hover efekt aplikuje i na tuto buňku.
- **Sekce B (majetek) je nyní omezená jen na přiřazenou odpovědnou osobu, vedoucího nebo jeho zástup** – dřív ji mohl vyplnit/podepsat kdokoli s přístupem k výstupnímu listu, stejně otevřeně jako sekci A.
- **Řádek "předávací protokol" (první řádek sekce A) je nyní vyhrazen jen vedoucímu odboru nebo jeho zástupu** – dřív ho (s potvrzovacím dialogem) mohl podepsat kdokoli jiný stejně jako běžný řádek sekce A.
- **Potvrzovací dialog "nepodepisujete svou agendu" se v sekci A zobrazí vždy** při podpisu cizího řádku, dřív se u návštěvníka bez vlastní přiřazené agendy přeskočil úplně.
- Zkrácen dlouhý potvrzovací text při uložení/zamčení nekompletního výstupního listu – detail (co a kdo) je už vidět v červeném přehledu nesplněné agendy na stránce.

---

## 0.16.0 – 2026-11-04

### Nové funkce

- **Vedoucí odboru, tajemník a jakákoli vyšší funkce dostanou při prvním přihlášení automaticky roli READONLY** – pokud praha6.cz/kitt6.cz e-mail není uvedený v `ENV` ani mu administrátor v appce ručně nastavil vyšší roli, appka při každém přihlášení znovu zkontroluje, jestli se daný e-mail objevuje jako vedoucí (`supervisorEmail`) u nějakého nástupu, odchodu, zaměstnanecké změny nebo vyhodnocení zkušební doby, případně jako aktuálně nastavený tajemník (`tajemnik_override` v administraci) – pokud ano, dostane READONLY namísto obyčejné role USER. Role USER se od teď vždy dopočítává znovu při každém přihlášení (dřív byla jednou nastavená role USER "trvalá" a nešlo z ní jinak než ručně v administraci) – v administraci roli USER nikdy nejde přiřadit ručně, takže to nic neomezuje. Netýká se to přístupu k veřejnému výstupnímu listu – ten se řídí výhradně seznamem osob k podpisu daného odchodu, ne rolí v appce.
- **Sekce A výstupního listu – odpověď „Ne" nyní vyžaduje poznámku, než se dá podepsat.** Pole poznámky je teď rostoucí textové pole (textarea, roste podle délky textu), řádek s odpovědí „Ne" se zvýrazní jemně červeně (oranžově, pokud k ní existuje i dodatečná poznámka – viz níže). Tlačítko „Podepsat" i „Podepsat v zastoupení" jsou u takového řádku bez poznámky needitovatelná (s vysvětlujícím tooltipem); stejnou kontrolu má navíc i server jako pojistku proti obejití přímým voláním API.
- **Nahoře ve výstupním listu (interně i ve veřejné verzi) se objeví červený přehledový banner se všemi aktuálně nesplněnými položkami** (odpověď „Ne"), s informací kdo a kdy to podepsal a s jakou poznámkou.
- **Oba závěrečné e-maily při 100% dokončení výstupního listu (Personálnímu oddělení i odcházejícímu zaměstnanci) nyní obsahují stejný červený přehled nesplněné agendy** jako banner v appce (agenda, kdo a kdy podepsal, poznámka). E-mail zaměstnanci navíc u nesplněné agendy žádá, ať to zkontroluje, protože by to mohlo ovlivnit předání zápočtového listu – Personální oddělení rozhodne případ od případu, jestli i tak zápočtový list vystaví. Nesplněná agenda se dál počítá do 100 % dokončení jako dřív, jen se nově takto viditelně upozorní.
- **Nový mechanismus „dodatečně vyřízeno"** – u každé podepsané položky s odpovědí „Ne" (v appce i ve veřejné verzi, i po úplném dokončení a zamčení výstupního listu) lze doplnit poznámku, že to bylo nakonec vyřízeno/odevzdáno/vyřešeno jinak, bez nutnosti znovu odemykat celý výstupní list. Uloží se okamžitě (vlastní tlačítko, ne přes hlavní uložení), zobrazí se oranžovou barvou jako odlišení od originální červené „Ne" poznámky a promítne se i do e-mailových přehledů výše.
- **Kompletní redesign okna „Seznam a správa osob k podpisu výstupního listu":**
  - Checkboxy pro výběr, komu se má (znovu) odeslat, se nově zobrazují jen na vyžádání – tlačítky **„Vybrat ručně"** (zobrazí prázdné checkboxy u všech karet), **„Vybrat neodeslané"** (zaškrtne jen dosud nepotvrzené/šedé karty) a **„Vybrat vše"** (zaškrtne úplně všechny); opětovné kliknutí na aktivní tlačítko výběr zase zruší a checkboxy schová. Checkboxy se navíc automaticky zobrazí, kdykoli je v okně rozpracovaná neuložená změna (nová/upravená osoba, odebrání, rozhodnutí o střetu zájmů), aby bylo vidět, co se při uložení skutečně odešle. Tlačítko „Vybrat vše" se samo přepne na „Zrušit výběr", pokud je už tak jako tak vše vybráno.
  - Všechny karty osob mají jednotnou výšku a šířku (polovina řádku dané agendy), řadí se pod sebe, ne vedle sebe; jméno, e-mail, funkce a odbor se nezalamují a zobrazují se celé.
  - Sekce B a sekce C mají vlastní barevné odlišení celého řádku (cyan / fialová), odlišné od „Přidání mimo běžnou agendu" (indigo).
  - **Sekce C je rozdělená na dvě samostatné části** – nahoře „Sekce C – předání agendy" s kartou odpovědné osoby, dole za dělicí čárou přes celou šířku „Sekce C – kontakt KITT6 v předání agendy na jiné funkční místo" s kartou kontaktu; `sectionCResponsible` je nově nezávislé pole (dřív to byl vždy automaticky vedoucí odboru).
  - Tlačítko ukládání přejmenováno na **„Odeslat a uložit"**; samostatné tlačítko **„Odeslat znovu všem"** (s potvrzovacím oknem) jen znovu rozešle pozvánky již potvrzeným, nezávisle na checkboxech.
  - Rozhodnutí o střetu zájmů je nově **povinné** – bez něj nejde kliknout na „Odeslat a uložit" (appka na to upozorní); po rozhodnutí se pole zvýrazní zeleně, lze ho ale kdykoli změnit i po uložení.
  - Formulář pro nastavení zástupce („Zastoupit") se teď otevírá přímo pod kartou osoby, která ho spustila, ne jako samostatný blok dole pod celým seznamem. Funguje i pro zatím nepotvrzené (návrhové) osoby – potvrdí se automaticky zároveň se zástupcem.
  - Editace karty (i e-mailu) u osoby, která už má odeslanou pozvánku, se nově jen zaškrtne/vybere a čeká na potvrzení tlačítkem „Odeslat a uložit" (dřív se uložilo do databáze okamžitě, bez čekání na hlavní potvrzení).
- **Nová notifikace při dílčí změně agendy u už pozvané osoby** – pokud se osobě, která má v seznamu k podpisu už potvrzenou pozvánku, přidá nebo odebere jen část agendy (ne celá role), dostane jeden e-mail s přehledem, co přesně se jí přidalo/odebralo a co jí zůstává – místo plného e-mailu o zrušení přístupu, který se posílá jen při odebrání úplně veškeré agendy.
- **Jedna osoba (stejný e-mail) jde nyní bez omezení přiřadit k libovolnému počtu různých agend/rolí najednou** – oprava několika míst, kde se při přiřazení/úpravě osoby, která už byla v seznamu u jiné role, agenda tiše přepsala (ztratila) nebo appka rovnou zablokovala uložení hláškou „Tento e-mail už je v seznamu" (typicky při úpravě e-mailu existující karty na e-mail, který už v seznamu je). Teď se agenda ve všech těchto případech správně sloučí k jednomu záznamu.
- **E-maily k sekci C (předání agendy) přepracované** – nejdřív krátká uvozující věta a tabulka s údaji o zaměstnanci a vedoucím odboru (kdo volbu zvolil a podepsal, včetně funkce a odboru), až pak vysvětlující text (bez zbytečného opakování jména/data, které je už v tabulce). U varianty „KITT6 předá na jiné funkční místo" je cílové funkční místo samostatná tabulka (číslo / název / odbor) až za vysvětlujícím textem, ne v jedné bublině. Formulace „na jiné funkční místo v rámci KITT6" nahrazena přesnější „na jiné funkční místo – zajištění provede KITT6", ať je jasné, že KITT6 předání jen zajišťuje, nejde o to, že by cílové místo bylo u KITT6.
- **Patička e-mailů opravena na „vedoucí Personálního oddělení"** (velké P).
- **Oprava chybějící funkce/odboru u vedoucího odboru ve výstupním listu** – appka při prvním vytvoření výstupního listu kopírovala jméno a e-mail vedoucího ze záznamu odchodu, ale jeho funkci a odbor nikdy, i když v databázi uložené byly. Nově se kopírují obě pole, ať je vedoucí dohledaný přímo ze záznamu odchodu nebo přes Systemizaci. Pokud funkce a odbor chybí i tam (typicky když byl vedoucí dřív zadaný ručně bez výběru z EOS), appka je při uložení karty vedoucího v okně „Seznam a správa osob k podpisu" nově sama dohledá v EOS podle e-mailu.
- **E-mail odcházejícího zaměstnance je nově editovatelný přímo v okně „Seznam a správa osob k podpisu"** – stejně jako u vedoucího odboru je karta zaměstnance needitovatelná, dokud na ní nekliknete „Upravit"; změna je do uložení jen dočasná (viditelná jen na kartě), po kliknutí na „Odeslat a uložit" se propíše přímo do záznamu odchodu (`EmployeeOffboarding.userEmail`). Jméno zaměstnance se zde needituje – pouze e-mail.
- **Vedoucí odboru v hlavičce výstupního listu se nyní správně sleduje podle záznamu odchodu, dokud nebyl odeslán seznam osob k podpisu** – dřív si hlavička výstupního listu vedoucího jen jednou „odfotila" při prvním vytvoření a dál už nereagovala na změny vedoucího přímo na záznamu odchodu (na rozdíl od e-mailu zaměstnance, který se čte živě). Nově platí totéž i pro vedoucího, dokud ještě nebyly odeslány pozvánky k podpisu – po jejich odeslání se dál řídí jen tím, co je uložené v okně „Seznam a správa osob k podpisu".
- **Manuální odeslání informačního e-mailu vedoucímu odboru** – nové tlačítko (obálka) u každého nástupu i odchodu v přehledu umožní HR kdykoli ručně poslat nebo znovu poslat vedoucímu úvodní informační e-mail o záznamu; appka ukáže, jestli a kdy už byl odeslán.
- **Potvrzení skutečného nástupu/odchodu s nedokončenými dokumenty/výstupním listem appka nejdřív nechá potvrdit** – pokud nejsou nástupní dokumenty, nebo výstupní list, 100 % hotové, appka se při potvrzení skutečného data zeptá, jestli je i tak zamknout; po potvrzení zamkne, zapíše do historie a pošle e-mail zaměstnanci i Personálnímu oddělení se seznamem, co bylo zamčeno. Zamykání dokumentů už nevyžaduje 100% hotovost ani u ručního zamykání v okně Dokumenty.
- **Vrácení skutečného nástupu/odchodu zpět mezi plánované se symetricky zeptá na odemčení** – pokud byly dokumenty/výstupní list zamčené, nabídne odemčení a zaměstnanci znovu pošle funkční odkazy na dosud nevyplněné dokumenty.
- **Zrušení (storno) nástupu/odchodu nově zároveň zruší všechny dosud nerozeslané připomínkové e-maily** čekající ve frontě pro daný záznam a informuje zaměstnance/Personální oddělení, že rozepsané dokumenty/podpisy už nejsou potřeba.
- **Vyhledávání osoby při zadání osobního čísla manuálně (nástup, odchod) nyní umí upozornit, že daná osoba už má evidovaný odchod**, místo aby ji ze seznamu jen tiše vyloučilo.

### Opravy

- Oprava konfigurace signatáře za SNEO, a.s. – čárka v názvu organizace se omylem parsovala jako oddělovač funkce a odboru, takže se název zobrazoval useknutý na dva řádky; opraveno.
- **Oprava tichého neodesílání e-mailů typu `SYSTEM_NOTIFICATION`** (např. informace HR o smazání/obnovení záznamu) – tyto úlohy se do e-mailové fronty zařazovaly, ale zpracování fronty pro ně nemělo žádnou větev, takže se nikdy neodeslaly. **Po nasazení je vhodné zkontrolovat `MailQueue`, jestli tam nezůstaly starší zaseknuté úlohy tohoto typu.**

---

## 0.15.0 – 2026-10-01

### Nové funkce

- **Hromadné akce u přehledu Nástupů i Odchodů** – u sekcí Plánované, Skutečné a Neuskutečněné je nové tlačítko „Hromadné akce" vedle tlačítka „Smazané záznamy" (barevně odlišené stejně jako tlačítko „Zaslat měsíční report" dané sekce; zobrazí se, jen když je v dané sekci víc než 1 záznam), které otevře okno se zaškrtávacím seznamem všech záznamů dané sekce (podle aktuálního filtru), seskupených po měsících s možností zaškrtnout rovnou celý měsíc nebo vše najednou. U Plánovaných jde vybrané najednou označit jako skutečně nastoupené/odešlé (ke dni jejich plánovaného nástupu/konce, zkušební doba resp. výpovědní lhůta se dopočítá automaticky stejně jako u jednotlivého záznamu) nebo jako neuskutečněné (u nástupů je důvod zrušení povinný stejně jako dnes u jednotlivého záznamu, u odchodů nepovinný). U Skutečných jde vybrané najednou vrátit zpět mezi plánované, nebo rovnou označit jako neuskutečněné (stejná možnost jako u Plánovaných). U Neuskutečněných jde vybrané najednou obnovit zpět do stavu před zrušením. Popisky tlačítek se podle počtu vybraných záznamů přepínají mezi jednotným a množným číslem (např. „Nastoupil" / „Nastoupili", „Odešel" / „Odešli"). Jde o čistě doplňkovou možnost k už existujícím akcím nad jednotlivým záznamem (nic se neruší ani nemění) a nenahrazuje červený banner u Odchodů pro prošlé nepotvrzené termíny (ten zůstává beze změny).
- **Žádost o pracovnělékařskou prohlídku jde poslat i bez vyplněného osobního dotazníku** – HR v záložce „Lékařská prohlídka" vidí pole datum narození a adresa trvalého pobytu vždy; dokud zaměstnanec nevyplní osobní dotazník, jde je ručně vyplnit přímo tam, jakmile dotazník vyplní, appka pole automaticky doplní a zamkne jeho údaji (ty mají vždy přednost). Tím jde žádost připravit a odeslat hned na začátku, společně s odkazy na nástupní dokumenty.
- **Samostatné odeslání žádosti o lékařskou prohlídku přímo ze záložky „Lékařská prohlídka"** – vedle stávající možnosti přiložit žádost v záložce „Nástupní dokumenty" (kde je primární odeslání odkazů na formuláře a žádost jen volitelná příloha) lze žádost odeslat i opačně, přímo odtud (primárně jen žádost); nabídne se i volitelné přiložení odkazů na nástupní dokumenty, ale jen u těch, co ještě nejsou vyplněné zaměstnancem – u už vyplněných dokumentů se znovuodeslání odkazu nenabízí (nemá smysl). Pokud už byla žádost odeslána dřív, zobrazí se to místo formuláře, aby nešlo odeslat podruhé.
- **Volba „Domluví se zaměstnanec sám" u termínu ÚLZ** – u varianty ÚLZ jde místo konkrétního data a hodiny zvolit, že si zaměstnanec termín domluví sám přímo s ústavem; e-mail zaměstnanci pak místo konkrétního času i místo dřívějšího obecného „termín Vám sdělí personální oddělení" napíše, že se má domluvit sám.
- **Malá informační hlavička se pozicí/odborem/oddělením** v okně Dokumenty, jednotně nad oběma záložkami („Nástupní dokumenty" i „Lékařská prohlídka").
- **Správa výstupního listu se nově otevírá na vlastní stránce** (`/odchody/[id]/vystupni-list`) místo modálního okna z přehledu Odchodů – stabilnější chování při podepisování více lidmi najednou, zpět vede vždy na přehled Odchodů. Stránka samotná existovala už dřív (používala se z detailu nástupu), teď se na ni odkazuje i z přehledu.
- **Jasné oddělení "co je potřeba nastavit a odeslat" od "samotného výstupního listu"** – na stránce výstupního listu je teď nejdřív karta "Nastavení a odeslání k podpisu" (střet zájmů, výpis majetku, předávaná agenda, odeslání k podpisu) a až pod tím samotné body výstupního listu k podpisu.
- **Střet zájmů musí být vědomě rozhodnutý před odesláním k podpisu** – dřív pole vždy mělo hodnotu ano/ne (výchozí ne), takže nešlo poznat, jestli to někdo vůbec vyplnil. Nově je to skutečná volba Ano/Ne bez výchozí hodnoty; dokud není vybraná, nejde výstupní list odeslat k podpisu (s vysvětlující hláškou).
- **Automatické hlídání prošlých plánovaných odchodů bez potvrzení** – pokud uplyne plánované datum odchodu a nikdo v appce nepotvrdil, jestli k odchodu skutečně došlo, objeví se nahoře v přehledu Odchodů červený banner s možností rovnou potvrdit ("Odešel") nebo označit jako neuskutečněný u každého jména; při více takových záznamech jde hromadně vybrat a vyřešit najednou. Personální oddělení navíc dostane den po plánovaném konci jednorázový e-mail s připomínkou a odkazem do přehledu.
- **Veřejná verze výstupního listu nyní skutečně rozlišuje role podle seznamu osob k podpisu** – odcházející zaměstnanec smí podepsat jen svůj vlastní řádek v hlavičce (nikdy ne za vedoucího ani jinou sekci), ale vidí celý výstupní list, historii změn a kdo co podepsal. Vedoucí odboru smí podepsat svůj podpis v hlavičce i řádek „předávací protokol" a má přístup do sekcí A a B, ale nesmí podepsat za zaměstnance. Ostatní podepisující nesmí na hlavičkové podpisy ani na sekci C (tu smí vyplnit a podepsat jen vedoucí nebo jeho zástup), mají přístup jen do sekce A a B. Konkrétní funkční signatáři (a jejich zástupci) smí podepsat i cizí řádek v sekci A, appka na to ale upozorní („Toto není vaše agenda"); důležité je, že se na ně dál spoléhají automatické připomínky – dokud nemají podepsané úplně všechny své přiřazené řádky, počítají se jako nepodepsaní.
- **Jednou podepsaný řádek v sekci A je uzamčený** – hodnotu Ano/Ne i poznámku u něj nejde dál měnit ani zrušit nikým jiným než tím, kdo podepsal (ten musí nejdřív zrušit svůj podpis). Prázdná poznámka se u uzamčeného řádku už nezobrazuje.
- **Redesign okna „Seznam a správa osob k podpisu výstupního listu"** – rozhodnutí o střetu zájmů je nahoře a odešle se/uloží až společně s ostatními změnami hlavním tlačítkem Uložit (s potvrzovacím oknem, co se komu odešle); odpovědné osoby za sekci B, sekci C (vedoucí odboru) a kontakt KITT6 jsou dole jako editovatelné „vizitky" propojené se zbytkem záznamu odchodu. Zavírací dialog při neuložených změnách nabízí Zůstat / Uložit / Zavřít bez uložení.
- **Oprava a zpřesnění zastupování** – zaškrtávátko přejmenováno na „Přidat jako zastupujícího za"; když se vybere zastoupení za osobu, která ještě není v seznamu, přidá se tam automaticky i ona a dostane dvojí info (vlastní pozvánka + info o zastoupení). Jednotný formát zobrazení u všech příjemců (jméno / e-mail / pozice - odbor, barevně odlišené poznámky kdo zastupuje koho) bez ohledu na to, jakým způsobem byli do seznamu přidáni.
- **Nový cron krok – kontrola před odesláním pozvánek** – dokud HR poprvé neodeslala žádnou pozvánku k podpisu, cron (od 1 měsíce před plánovaným koncem, u krátké výpovědní doby hned) upozorní, pokud chybí vedoucí odboru nebo není rozhodnutý střet zájmů.
- **Rozšířený rozvrh cílených připomínek** – z 14/7/3/2/1 na 14/7/5/3/2/1/0 dní před koncem; e-mail navíc obsahuje poznámku podle role (zaměstnanec / vedoucí / odpovědná osoba za sekci B), i při přímém (nikoli jen zastupujícím) odeslání pozvánky. Nový souhrnný report pro HR na stejné dny nahrazuje starší samostatnou 30/14/7/3/2/1denní upomínku.
- **E-mail zaměstnanci o dokončení** nově obsahuje i výzvu HR, ať si se zaměstnancem domluví předání zápočtového listu a poté výstupní list označí jako hotový a zamkne.
- **Přepracovaná pozvánka pro odcházejícího zaměstnance** – nově obsahuje očíslované kroky (1. fyzické vrácení majetku s přehledem odpovědných osob a kanceláří, 2. elektronický podpis se zvýrazněným tlačítkem a odkazem, 3. dokončení a vyzvednutí zápočtového listu) a kontaktní kartu Personálního oddělení v patičce.
- **Stažení PDF výstupního listu uvolněno i pro nedokončený list** – kdokoli s potvrzenou pozvánkou k podpisu (přihlášený přes praha6/kitt6 e-mail) smí stáhnout PDF, dokud list není uzamčený, bez ohledu na to, jestli je 100 % podepsaný.
- **Historie výstupního listu** je nově viditelná i odcházejícímu zaměstnanci ve veřejné verzi (dřív jen interní ADMIN/HR/IT).
- **Odpovědná osoba za sekci B** se při změně na jinou osobu automaticky propíše do seznamu příjemců k podpisu, aby jí šla odeslat pozvánka.
- **Odkaz „Přidat do kalendáře" odstraněn ze skutečných nástupů/odchodů a z personálních změn v měsíčních reportech** (u plánovaných nástupů/odchodů zůstává).
- **Redesign e-mailu pozvánky odcházejícímu zaměstnanci** – kroky 1–3 jsou nově tři samostatné, barevně odlišené karty s číslovaným odznakem, aby byly v e-mailu dobře vizuálně oddělené a výrazné.
- Tlačítko „Podepsat přesto" (u podpisu cizího řádku v sekci A) přejmenováno na „Přesto podepsat".
- Potvrzovací okno při ukládání seznamu osob k podpisu nově přesně rozlišuje, jestli se při uložení skutečně odešle nějaký e-mail – pokud ne (např. odebrání nikdy nepozvaného Právního odboru), nabídne jen „Uložit", ne „Uložit a odeslat".
- **E-maily o zastoupení a odebrání přepracovány na stejnou strukturu jako ostatní e-maily** – informace o zaměstnanci/odchodu je v samostatné tabulce, oddělené od informace o zástupci; e-mail zastupovanému nově obsahuje celé jméno, pozici a odbor zástupce a kontakt na Personální oddělení při nejasnostech. Při zrušení zastoupení dostává informaci (se stejnou strukturou, jen o zrušení) i původní zastupovaná osoba – dřív ji nedostala žádnou.
- Odebrání příjemce, kterému už byla dříve odeslána pozvánka k podpisu, po uložení pořád správně odesílá informační e-mail o odebrání (ověřeno, beze změny v mechanismu) – jen přepracovaný do přehlednější podoby se stejnou tabulkou jako ostatní e-maily.
- **E-mail o odebrání ze seznamu osob k podpisu přepracován na stejnou strukturu jako ostatní e-maily** – dřív jedna hutná věta se jménem, pozicí, odborem i datem odchodu zaměstnance, nově samostatná informační tabulka stejná jako u ostatních e-mailů k výstupnímu listu, oddělená od úvodní a závěrečné věty.
- **Sekce C (předání agendy) – oba informační e-maily nově uvádějí jméno a pozici/odbor vedoucího odboru** – e-mail na KITT6 kontakt i e-mail každé vybrané odpovědné osobě nově obsahuje celé jméno a pozici/odbor konkrétního vedoucího odboru, který danou volbu předání zvolil, místo obecné věty „Vedoucí odboru v rámci výstupního listu zvolil(a), že…".
- **Sekce C – změna již potvrzené volby po podpisu a uložení nově zruší předchozí informaci** – pokud vedoucí odboru po dřívějším podepsaném a uloženém předání agendy (KITT6 kontakt, nebo konkrétní odpovědné osoby) volbu znovu otevře, změní (jiný způsob předání, jiné cílové funkční místo u KITT6, jiný seznam odpovědných osob) a znovu podepíše a uloží, appka už dřív upozorněným osobám/kontaktu automaticky pošle e-mail se stejnou tabulkou, že tato dřívější varianta byla zrušena a byl potvrzen jiný způsob předání – žádné další kroky z jejich strany už nejsou potřeba. Platí jen pro skutečně odeslané informace (ne pro nikdy nenotifikované), e-mail se posílá jen při znovu podepsaném a uloženém výstupním listu (ve shodě s pravidlem, že platná je jen podepsaná volba), a to v interní appce i přes veřejný odkaz.
- **Nové potvrzovací okno „Uložit výstupní list?" před každým uložením** – shrnuje, co se po uložení skutečně odešle (nové pozvánky/info k sekci C, oznámení o zrušení dřívější volby KITT6 nebo odpovědným osobám, které v nové volbě už nejsou), a pokud přihlášený ve veřejné verzi ještě nemá podepsané všechny své řádky, upozorní, že mu budou dál chodit automatické připomínky. Tlačítka „Uložit a odeslat" / „Zpět k úpravě" (needitovalo se nic). Platí jednotně pro všechna místa uložení – tlačítko v samotném výstupním listu, tlačítka na stránce kolem něj i „Uložit a odejít" v okně o neuložených změnách.
- **Sekce C (předání agendy) nyní nezávisí na stavu sekce B (majetek)** – dřív šlo sekci C podepsat až po vyplnění majetku v sekci B, i když obě sekce řeší různé osoby a věci. Podpis sekce C teď blokují jen vlastní pole volby C.
- **Podpis hlavičky vedoucího odboru a řádku „předávací protokol" v sekci A jsou nyní samostatné** – dřív se podepisovaly/zrušily vždy společně jedním kliknutím, i když jde o dvě různé věci. Appka ale při uložení (ve veřejné verzi, pro osobu nastavenou jako vedoucí odboru daného odchodu) vždy zkontroluje, že vedoucí má hotové všechny tři své povinnosti – podpis hlavičky, podpis řádku „předávací protokol" v sekci A a vyplnění/podpis sekce C – a chybějící vypíše v potvrzovacím okně při uložení.
- **Nová varianta pozvánky k podpisu pro vedoucího odboru** – má vlastní záhlaví „Pozvánka k podpisu – Vedoucí odboru" a doplněný výčet, co přesně jako vedoucí podepisuje (hlavička, sekce A – předávací protokol, sekce C – způsob předání agendy), stejně v prvotní pozvánce i v cílených připomínkách.
- **E-mail o zástupci k podpisu nově obsahuje celou tabulku s údaji o zástupci** (jméno, funkce, odbor), ne jen jméno ve větě.
- **Rodově neutrální formulace napříč appkou i e-maily** (odchody, nástupy, lékařská prohlídka, historie změn, zastavení zkušební doby, okno Osoby k podpisu výstupního listu) – namísto dřívějšího hádání rodu podle koncovky příjmení a obouvariantních zápisů typu „zaměstnanec/zaměstnankyně", „byl/a", „Rozhodl(a)" appka nově používá formulace, které rod osoby vůbec nepotřebují (trpný rod, podstatná jména, přítomný čas – např. „Rozhodnuto", „Smazáno", „Nejste přihlášeni"). Výjimkou zůstávají tři nástupní dokumenty s právně závazným zněním (čestné prohlášení, osobní dotazník, mzdový dotazník), kde se zachovává původní obouvariantní zápis.
- **Kontaktní karty Personálního oddělení (jména, telefony, e-maily) jsou nyní v patičce e-mailů specifických pro konkrétní nástup/odchod** (pozvánky a připomínky k výstupnímu listu, nástupní dokumenty, žádost o lékařskou prohlídku apod.) – dřív je mělo jen pár e-mailů, ostatní měly jen obecnou větu bez konkrétního kontaktu. Souhrnné měsíční reporty (nástupy, odchody, personální změny, kombinovaný report) si zachovávají svůj dosavadní, neměnný formát patičky.
- **Oprava vyhledávání osob v EOS, kdy se někteří lidé nedali najít žádným hledaným výrazem** – výpis „všech" zaměstnanců pro výběr osoby (např. vedoucího odboru v okně Osoby k podpisu výstupního listu) byl omylem useknutý na maximálně 1000 záznamů ještě dřív, než appka stihla hledaný text vyfiltrovat; lidé nad tímto pořadím se tak nedali najít vůbec. Limit se nyní uplatňuje jen tam, kde má smysl (omezený dotaz), ne při načítání kompletního seznamu pro vyhledávání/scrollování.
- **Oprava a zpřesnění hledání osob podle zadaného textu (ne jen v celém procházeném seznamu)** – míst, kde appka posílá zadaný text přímo do EOS (např. okno „Firemní účty", automatické dohledání vedoucího u vyhodnocení zkušební doby), se dřív při zadání jen jednoho slova hledalo vždy pouze podle křestního jména, takže hledání podle příjmení (nejčastější případ) nic nenašlo. Appka nyní pro textové hledání vždy stáhne celý seznam z EOS a hledá v něm podle příjmení, jména, titulu, pozice, odboru, oddělení, e-mailu i osobního čísla zároveň – nezávisle na tom, co umí filtrovat podle jednotlivých polí samotné EOS.
- **Hromadné podepsání/zrušení podpisu více řádků sekce A najednou** – kdo má v sekci A (vyrovnání závazků) přiřazeno víc řádků, má nově nad tabulkou souhrnný řádek se stavem a tlačítky „Podepsat všechny své řádky", „Podepsat všechny v zastoupení" a „Zrušit podpis všech" namísto podepisování/rušení po jednom.
- **Tlačítko „Uložit" nyní napříč celou appkou při ukládání vždy zobrazuje viditelný spinner přímo v tlačítku** (ne jen změnu textu), aby bylo jasné, že se čeká a nešlo omylem kliknout znovu nebo odejít jinam – doplněno i do tlačítek, kde dosud chyběl jakýkoli vizuální indikátor probíhajícího ukládání (výstupní list – interní i veřejná stránka, okno o neuložených změnách, lékařská prohlídka, vyhodnocení zkušební doby, vyjádření tajemníka).
- **Nové hlídání nových nástupů/odchodů bez vedoucího odboru** – u nástupů a odchodů založených ode dne, kdy tato automatika poprvé proběhne (starší záznamy se do ní nezahrnou), cron denně kontroluje, jestli má záznam vyplněného vedoucího odboru. Pokud ne, posílá o tom opakovanou denní upomínku Personálnímu oddělení, dokud vedoucí nebude doplněn. Pokud vedoucí vyplněný je, dostane jednorázový informační e-mail, že byl zaevidován nový předpokládaný nástup/odchod, u kterého je uveden jako vedoucí, s odkazem na záznam v appce a instrukcí k přihlášení (firemní Google účet, čtecí přístup; kdyby se nedostal, kontakt na administrátora appky nebo na Personální oddělení).
- **Volitelné dodatečné informování vedoucího odboru o změně, zrušení, smazání nebo přeřazení záznamu** – pokud už vedoucímu u konkrétního nástupu/odchodu dříve přišla výše uvedená úvodní informace a někdo pak v appce upraví důležitý údaj (jméno, pozici, odbor, oddělení, plánované datum), záznam zruší nebo smaže, nebo se u záznamu změní vedoucí, appka se po uložení zeptá, jestli chce o této změně vedoucího e-mailem informovat (okno Ano/Ne, nic se neposílá automaticky). Při změně vedoucího je možné informovat zvlášť původního vedoucího (že byl odebrán) i nového (stejná úvodní informace jako u nového záznamu). U běžné změny údajů e-mail obsahuje přehled, co přesně se změnilo oproti poslední zaslané informaci.
- **Jednotná ochrana proti ztrátě rozepsaných změn ve všech formulářích a dotaznících** – zavření okna/stránky křížkem, tlačítkem zpět nebo zavřením záložky s nerozepsanou prací teď vždy zobrazí stejné stylizované okno „Neuložené změny" (Zůstat / Odejít bez uložení / Uložit a odejít, podle toho, jestli je odsud možné rovnou uložit) namísto nekonzistentních starších hlášek, nebo – v několika místech, kde chyběla úplně – bez jakéhokoli varování. Platí nově i pro: osobní dotazník, čestné prohlášení a mzdový dotazník (veřejné vyplňování i interní editaci), formuláře nástupu, odchodu a zaměstnanecké změny, okno Dokumenty (žádost o lékařskou prohlídku) a veřejné vyhodnocení zkušební doby včetně vyjádření tajemníka. Při skutečném zavření celé záložky/reloadu prohlížeče zůstává (z bezpečnostních důvodů prohlížeče, to nejde ovlivnit) nativní dotaz prohlížeče, ale ten se nově spoléhá na stejný mechanismus všude stejně.
- **Vyhodnocení zkušební doby úplně vypnuto v appce** (agendu od 30. 10. 2026 přebírá Systemizace, která si sama rozesílá pozvánky a upomínky) – zmizelo z karty Dokumenty, veřejný odkaz i všech API rout vrací informaci, že bylo přesunuto jinam. Dřívější automatika (cron) byla ve verzi 0.14.0 odpojená jen od e-mailové fronty; teď je nedostupné i ruční ovládání (tlačítka, formulář). Historie dřívějších vyhodnocení zůstává v appce dál vidět, nic se nemaže. Ovládané jedním přepínačem pro případné budoucí obnovení.
- **Nová žádost o pracovnělékařskou prohlídku u nástupů** – HR v kartě Dokumenty (záložka „Lékařská prohlídka") vyplní pracovní zařazení (předvyplněné podle pozice u nástupu, lze upravit), druh práce, režim práce, rizikové faktory a profesní riziko (Ano/Ne, při Ano i popis), kategorii práce a druh prohlídky (vstupní/periodická/mimořádná/výstupní/následná – u všech kromě vstupní nově i povinný důvod) a variantu vstupní prohlídky (ÚLZ s termínem, nebo vlastní praktický lékař). Appka z toho vygeneruje žádost přesně ve vzhledu skutečného formuláře úřadu (logo a hlavička Prahy 6), kterou HR vytiskne, nechá podepsat a orazítkovat, naskenuje a nahraje zpět do appky – teprve tenhle nahraný podepsaný sken appka přikládá k e-mailu zaměstnanci (appka sama žádný podpis/razítko nedokresluje).
- **Odkazy k nástupním dokumentům a žádost o lékařskou prohlídku lze poslat jedním e-mailem** – v okně Dokumenty jde k odkazům na dokumenty navíc zaškrtnout i přiložení žádosti o lékařskou prohlídku (nabídne se, jen když je v appce vyplněno vše potřebné a podepsaná žádost nahraná, jinak appka napíše, co ještě chybí). E-mail pak obsahuje obě části pod sebou – nejdřív odkazy na dokumenty, pod tím instrukce ke vstupní prohlídce podle zvolené varianty v barevných kartičkách a přiložené PDF.
- **Nová připomínka pro HR – nástupní dokumenty ani žádost o lékařskou prohlídku nebyly odeslány** – 7 dní po založení záznamu nástupu (ne podle plánovaného data nástupu) upozorní HR, pokud ještě nebyly odeslány odkazy k vyplnění nástupních dokumentů a/nebo žádost o lékařskou prohlídku; pokud se do 3 dnů nevyřeší, připomínka se opakuje každé 3 dny. Pokud u jednoho nástupu platí obě upozornění zároveň (dokumenty i žádost), pošle se jeden společný e-mail s oběma částmi místo dvou samostatných.
- **Nová připomínka pro HR – nepotvrzený skutečný nástup** – jakmile uplyne plánovaný den nástupu a nikdo v appce nepotvrdil, že k nástupu skutečně došlo, appka o tom pošle Personálnímu oddělení e-mail (víc takových nástupů ve stejný den se sejde v jednom společném e-mailu); opakuje se každé 3 dny, dokud se skutečný nástup nepotvrdí nebo se záznam nezruší/nesmaže.
- **Nové jednoznačné pole „stav připravenosti nástupních dokumentů"** (`documentsReadinessStatus`: rozpracováno / připraveno / uzamčeno) – appka sama pozná a označí, kdy jsou u nástupu kompletně hotové všechny 3 nástupní dokumenty i odeslaná žádost o lékařskou prohlídku, jako jednoznačný podklad pro budoucí napojení Systemizace nebo jiného API na tato data. Jakmile appka pozná, že je vše hotové, upozorní o tom Personální oddělení e-mailem (opakovaně každé 3 dny, i po přechodu nástupu na skutečný), ať to v okně Dokumenty označí jako hotové a zamkne – od té chvíle jde zamčený stav odemknout jen HR nebo administrátorovi, a dokud je záznam zamčený, nejde dál upravovat nástupní dokumenty ani žádost o lékařskou prohlídku.
- **Nová připomínka pro HR – hotový výstupní list, který zůstal odemčený** – pokud je výstupní list 100 % kompletní a podepsaný, ale v appce ho nikdo neoznačil jako hotový/uzamčený, cron o tom opakovaně připomíná každé 3 dny, dokud ho HR neuzamkne.
- **Opakovaná (ne jen jednorázová) připomínka nepotvrzeného skutečného odchodu** – upomínka HR na prošlý plánovaný konec bez potvrzení, zda k odchodu skutečně došlo, se nově opakuje každé 3 dny (dřív šlo o jednorázový e-mail přesně den po plánovaném konci), stejně jako obdobná nová připomínka u nástupů.
- **Odkaz „Přidat do kalendáře" zúžen jen na měsíční/kombinované reporty** – u pozvánek a připomínek k výstupnímu listu, u vyhodnocení zkušební doby a u žádosti o lékařskou prohlídku se už nenabízí (tyto e-maily jdou vždy jednomu konkrétnímu člověku, ne jako hromadný report).
- **Pozvánka i cílené připomínky pro vedoucího odboru u výstupního listu nově ukazují jeho tři povinnosti jako samostatné barevné kartičky** (hlavička, sekce A – předávací protokol, sekce C – způsob předání agendy) místo prostého výčtu v jedné žluté krabičce.
- **Přepracované e-maily k zastoupení u výstupního listu** – oznámení původní osobě přejmenováno na „Oznámení o přiřazení zástupce k vaší agendě" a poznámka, že i přesto může podepsat sama, je teď v samostatné bublině za tabulkou se zástupcem; e-mail zástupci přejmenován na „Oznámení o přiřazení jako zástupce" a má novou bublinu „O vaší roli zástupce" se shrnutím, za koho a jakou agendu podepisuje.

### Opravy

- Oprava chyby, kdy přepnutí „Obsahuje výstupní list střet zájmů?" u ještě neodeslaného seznamu přepsalo celý rozpracovaný návrh zpět na výchozí – teď se vždy jen přidá/odebere Právní odbor.
- Oprava zobrazení jména u statických signatářů a Právního odboru – pozice a odbor se nově správně rozdělí do samostatných polí místo aby zůstaly slité v poli jméno.
- Oprava chybějící kontroly podpisu sekce C u vedoucího odboru v cronu (dřív stačil jen podpis v hlavičce).
- **Oprava mezery v oddělení rolí od admin oprávnění** – role nastavená v administraci appky (ADMIN/HR/IT/READONLY) se dřív i ve veřejné verzi počítala jako automatické oprávnění podepisovat, bez ohledu na to, jestli je dotyčný v seznamu osob k podpisu daného výstupního listu. Teď se ve veřejné verzi vždy řídí výhradně příslušností k tomuto seznamu.
- Oprava: odcházející zaměstnanec mohl ve veřejné verzi stále měnit Ano/Ne a poznámku v sekci A a podepsat sekci B (pole „Vydávající") – obě místa teď respektují, že zaměstnanec smí jen sledovat, ne upravovat ani podepisovat.
- Oprava chybějící pozice/odboru u příjemců – dohledávání v EOS adresáři omylem vylučovalo právě odcházejícího zaměstnance (má aktivní záznam odchodu), takže se jemu samotnému nikdy nedohledala pozice/odbor; opraveno i párování podle jména pro případy jiného pořadí nebo formátování.
- Oprava chybějící pozice/odboru u vedoucího odboru v seznamu příjemců – doplňuje se přímo z autoritativních dat karty vedoucího, ne jen nejistým dohledáním podle jména v adresáři.
- Odstraněn zbytečně duplicitní nadpis „Výstupní list – [jméno]" na interní stránce výstupního listu (stejné jméno už zobrazuje karta pod ním).
- Oprava zobrazení příjemců se shodným e-mailem jako jiný řádek v seznamu (typicky nový zástupce se shodou e-mailu) – jméno, e-mail i pozice/odbor se dřív u druhého výskytu skrylo a zelená poznámka „Zastupuje za" tak vizuálně splynula se špatným, nesouvisejícím řádkem. Teď se u každého řádku vždy zobrazí jeho vlastní identita, se stejnými rozestupy a dělicí čárkou mezi všemi záznamy.
- Popisek „zastupuje za" sjednocen na velké počáteční písmeno, stejně jako „Zastupuje:".
- **Oprava mezery v public verzi – odebraný příjemce byl i tak vidět, pokud měl roli ADMIN/HR/IT** – kontrola na zrušený přístup (`revokedAt`) ve veřejném API (`/api/odchody/public/[token]`, čtení i ukládání) se dřív přeskakovala pro interní role. Teď platí pro všechny stejně – odebraná osoba uvidí jen hlášku „Nemáte přístup k podpisu tohoto výstupního listu. Pokud je něco v nepořádku, kontaktujte Personální oddělení.", žádná data výstupního listu, dokud ji HR nevrátí zpět do seznamu.
- Podpis „Za Odbor služeb potvrzuje správnost Výpisu" (sekce B) je nově přímo needitovatelné (disabled) tlačítko s vysvětlujícím tooltipem, dokud není vyplněn majetek nebo zaškrtnuto „žádný majetek" – dřív šlo kliknout a teprve pak se zobrazila chybová hláška.
- **Zpřísnění ochrany proti opakovanému odeslání e-mailu o předání agendy na KITT6** – dřív se spoléhalo jen na kontrolu na straně prohlížeče; teď i server (`/handover-kitt6-notify`) sám odmítne znovu odeslat stejnou volbu (stejné cílové funkční místo), dokud se skutečně nezmění.
- **Oprava procenta rozpracovanosti rozpracovaného výstupního listu** – úplně nevyplněný výstupní list dřív ukazoval 13 %, ne 0 %, protože kontrola „podpis předání agendy vedoucím" se počítala jako automaticky splněná, dokud sekce C vůbec nebyla vyplněná. Teď se do výpočtu zapojí až ve chvíli, kdy je způsob předání agendy skutečně zvolený.
- Po rozpojení podpisu hlavičky a sekce A doplněna chybějící kontrola v cronu – „vedoucí má hotovo" nyní vyžaduje i podpis řádku „předávací protokol" v sekci A, ne jen hlavičku a sekci C.
- Opraveny dvě upozornění ve veřejné verzi výstupního listu (pro vedoucího odboru a odpovědnou osobu za sekci B), která barevně splývala s podkladem celé karty – nyní jsou vizuálně odlišená.
- Opraveno mírně křivé zalomení řádku se jménem/odborem a odznakem „Vaše agenda" na mobilním zobrazení sekce A.
- **Oprava nestability při přihlašování** – appka si při každém jednotlivém požadavku (ne jen při přihlášení) ověřovala roli a přístup dotazem do databáze, což se dělo i v middlewaru. To byl pravděpodobný zdroj ojedinělých chyb hned po přihlášení (zvlášť při úplně prvním přihlášení nového účtu), kdy pomohlo načtení stránky znovu. Nově se role/přístup z databáze dotahuje jen při přihlášení nebo výslovné obnově session, jinak appka použije už jednou načtenou hodnotu.
- **Oprava chyby, kdy klik na odkaz z e-mailu bez předchozího přihlášení skončil rovnou na „Nemáte přístup"** místo nabídky přihlášení – middleware nově rozpozná i neúplnou/vadnou session (bez e-mailu) jako nepřihlášenou a správně přesměruje na přihlašovací stránku.
- **Ochrana neuložených změn nově funguje i při kliknutí na tlačítko zpět v prohlížeči** (ne jen při zavření záložky nebo při tlačítku v appce) – zobrazí se stejné stylizované okno „Neuložené změny" namísto prostého odchodu ze stránky. Platí všude, kde je ochrana nasazená (viz výše). Při skutečném zavření celé záložky zůstává nativní dotaz prohlížeče (to appka nemůže ovlivnit).
- **Oprava souběžného ukládání výstupního listu více lidmi najednou** – appka dřív u některých polí hlavičky (střet zájmů, "žádný majetek", jméno/pozice/odbor vedoucího, volba způsobu předání agendy v sekci C, poznámky HR) mohla při téměř současném uložení od dvou lidí přepsat čerstvější změnu tou starší, aniž by to bylo poznat (žádná chyba, jen tichá ztráta dat). Nově appka pozná, jestli konkrétní uživatel dané pole opravdu sám změnil oproti tomu, co měl načtené, a pokud ne, zachová aktuální hodnotu z databáze místo staré hodnoty z formuláře. Podpisy a řádky sekce A měly tuto ochranu (nikdo cizí nepřepíše už podepsaný řádek) už dřív.
- **Otevřený výstupní list si nyní tiše dotahuje čerstvá data na pozadí** (každých ~45 s) – pokud mezitím někdo jiný podepsal svůj řádek/sekci nebo změnil pole, které vy sami neupravujete, promítne se to do vašeho otevřeného formuláře bez nutnosti ho znovu otevírat. Pole, která právě sami rozepisujete, se tím nepřepíšou.

Vyžaduje databázovou migraci (nové hodnoty `OFFBOARDING_DEPARTURE_CONFIRMATION` a `NEW_RECORD_MANAGER_NOTICE` v enumu `MailJobType` pro frontu e-mailů, nové pole `note` u `ExitChecklistItem`, nová pole k žádosti o lékařskou prohlídku u `EmployeeOnboarding`, nová tabulka `MedicalExamSignedFile` pro nahranou podepsanou žádost, nový enum `OnboardingReadinessStatus` (`IN_PROGRESS`/`READY`/`LOCKED`) s poli `documentsReadinessStatus`, `documentsReadyAt`, `documentsLockedAt`, `documentsLockedBy` u `EmployeeOnboarding` pro stav zamčení nástupních dokumentů, nová pole `medicalExamBirthDate`/`medicalExamAddress` u `EmployeeOnboarding` pro ruční zadání datumu narození a adresy k žádosti o lékařskou prohlídku, a nové pole `medicalExamSelfArranged` u `EmployeeOnboarding` pro volbu „termín u ÚLZ si domluví zaměstnanec sám") – bez dalších změn dat.

---

## Deployment checklist k verzi 0.15.0

- [ ] Nasadit migrace `add_offboarding_departure_confirmation_mail_type` a `add_exit_checklist_item_note`.
- [ ] V přehledu Odchodů kliknout na "Výstupní list" u řádku a ověřit, že se otevře stránka (ne modál) a tlačítko zpět vede na Odchody.
- [ ] U výstupního listu bez nastaveného střetu zájmů ověřit, že odeslání k podpisu je zablokované, a po výběru Ano/Ne se odemkne.
- [ ] Testovacímu odchodu nastavit `plannedEnd` pár dní do minulosti (bez `actualEnd`, bez `cancelledAt`) a ověřit banner v Odchodech i hromadné okno při více záznamech.
- [ ] Zavolat `/api/cron/offboarding-notifications?force=true` pro odchod s `plannedEnd` přesně včera a ověřit, že vznikne právě jeden e-mail v `MailQueue` (a při opakovaném volání znovu ne).
- [ ] Ve veřejné verzi výstupního listu vyzkoušet přihlášení jako odcházející zaměstnanec, jako vedoucí odboru a jako běžný podepisující a ověřit, že každý vidí/smí jen to, co má.
- [ ] Ověřit, že `/vyhodnoceni-zkusebni-doby/*` a karta Dokumenty už vyhodnocení zkušební doby nikde nenabízí k ovládání (jen případná historie).
- [ ] U testovacího nástupu vyplnit žádost o lékařskou prohlídku, vygenerovat PDF, zkontrolovat shodu s firemním formulářem (logo, pole), nahrát zpět jako "podepsané" a ověřit, že se teprve pak dá zaškrtnout a odeslat spolu s odkazy na dokumenty.
- [ ] Zavolat `/api/cron/probation-notifications?force=true` pro nástup starý 7+ dní bez odeslaných dokumentů/žádosti a ověřit, že HR dostane připomínku (případně spojenou); zavolat znovu týž den a ověřit, že se neposílá podruhé.
- [ ] Testovacímu nástupu nastavit `plannedStart` do minulosti bez `actualStart` a zavolat `/api/cron/probation-notifications?force=true` – ověřit, že HR dostane „nastoupil opravdu?" e-mail (víc takových nástupů najednou v jednom e-mailu).
- [ ] U nástupu se 100% hotovými dokumenty i žádostí ověřit přepnutí `documentsReadinessStatus` na `READY`, e-mail HR s výzvou k uzamčení, funkční tlačítko „Označit jako hotové a zamknout" v okně Dokumenty a že zamčený záznam blokuje další úpravy dokumentů/žádosti (423), dokud HR/ADMIN neodemkne.
- [ ] U Nástupů i Odchodů v každé ze 3 sekcí (Plánované/Skutečné/Neuskutečněné) vyzkoušet tlačítko „Hromadné akce" – vybrat víc záznamů (i přes „vybrat celý měsíc") a ověřit, že hromadná akce odpovídá akci u jednotlivého záznamu (stejný přepočet zkušební doby/výpovědní lhůty, stejné cílové stavy), že popisky tlačítek sedí na počet vybraných (1 vs. víc) a že se seznam po dokončení správně obnoví.
- [ ] U nástupu bez vyplněného osobního dotazníku zkusit v záložce „Lékařská prohlídka" ručně doplnit datum narození a adresu, vygenerovat žádost a ověřit, že se v PDF použijí; po doplnění dotazníku ověřit, že pole zešednou a doplní se údaji z dotazníku (ty mají přednost).
- [ ] V záložce „Lékařská prohlídka" vyzkoušet samostatné odeslání žádosti – nejdřív u nástupu s nevyplněnými nástupními dokumenty (má nabídnout přiložení odkazů), pak u nástupu se všemi dokumenty vyplněnými (nemá nabídnout nic k přiložení) – a ověřit, že po odeslání zmizí formulář a zobrazí se datum odeslání, aby nešlo odeslat podruhé.
- [ ] U varianty ÚLZ vyzkoušet přepnutí na „Domluví se zaměstnanec sám" a ověřit, že se nevyžaduje datum/čas a že e-mail zaměstnanci obsahuje odpovídající text místo konkrétního termínu.

---

## 0.14.0 – 2026-09-29

### Nové funkce

- **Přehlednější odkazy k vyplnění nástupních dokumentů** – karta dokumentu nově ukazuje jeden ze 4 jasných stavů („Nezasláno, je potřeba zaslat" / „Zasláno, čeká na vyplnění" / „Zasláno a vyplněno" / „Platnost odkazu vypršela, je potřeba nový odkaz"), barevně odlišených (šedá/oranžová/zelená/červená), a datum posledního odeslání natrvalo z databáze (dřív se ztrácelo po zavření okna). U vypršených odkazů se nahoře v seznamu dokumentů objeví upozornění s tlačítkem „Vygenerovat nové odkazy", které obnoví najednou jen dosud nevyplněné dokumenty (vyplněné/podepsané se nedotkne) a rovnou připraví e-mail k odeslání. Sekce „Odeslat e-mail s odkazy" navíc při otevření okna Dokumenty automaticky předvybere k odeslání jen dokumenty, které opravdu čekají na odeslání (ne ty, co jsou už v pořádku odeslané nebo vypršelé a čekají na obnovu odkazu).
- **Automatické e-mailové připomínky k nástupním dokumentům** – zaměstnanci přijde upozornění 3 dny před vypršením odkazu k vyplnění, Personálnímu oddělení přijde upozornění v den vypršení, pokud dotazník pořád není vyplněný. Nově navíc dostane Personální oddělení upozornění i na dokumenty, které ještě vůbec nebyly zaměstnanci odeslány (3 dny před plánovaným nástupem, případně i zpětně po termínu nástupu). Počítá se jen od chvíle, kdy byl odkaz opravdu odeslán, ne od jeho vytvoření. Běží na stejném stávajícím denním spouštěči jako dřívější cron pro zkušební dobu, žádné nové nastavení plánovače není potřeba.
- **Kontrola shody jména a e-mailu s nástupem** – pokud si zaměstnanec při vyplňování osobního nebo mzdového dotazníku zadá jiné jméno/příjmení/tituly (nebo e-mail) než má v nástupu, upozorní se na to Personální oddělení v notifikačním e-mailu a informace se zapíše i do historie dokumentu v appce.
- **Automatické předvyplnění společných údajů** mezi osobním a mzdovým dotazníkem – když je jeden z nich už vyplněný, druhý nabídne převzetí shodných údajů (jméno, rodné příjmení, rodinný stav, datum a místo narození, rodné číslo, státní občanství, adresa trvalého pobytu) jedním kliknutím, stále editovatelné.
- **Nový sloupec „Nástupní dokumenty" v přehledu Nástupů** – u každého ze tří dokumentů (čestné prohlášení, osobní dotazník, mzdový dotazník) barevná ikonka a jeho název rovnou v tabulce, bez nutnosti otvírat detail; přesný stav (zasláno/vyplněno/vypršelo) se zobrazí po najetí myší. Barvy jsou sjednocené i v modálním okně Dokumenty: červená = vypršelo, oranžová = zasláno a čeká na vyplnění, zelená = zasláno a vyplněno, šedá = zatím nezasláno.
- **Osobní dotazník** – „Stát narození" je nově výběr ze seznamu zemí (dřív volný text), telefon kontaktní osoby má předvolbu země stejně jako hlavní telefonní pole.
- **Čestné prohlášení** – „Typ výkonu práce" zabírá celou šířku řádku a doplněno chybějící pole „Jiné" pro upřesnění; „Zaměstnavatel" sjednocen na stejný typ pole jako „Název pracovní pozice"; „Popis pracovní činnosti" přejmenováno na „Druh práce" s vysvětlující poznámkou.
- **E-maily pro HR a mzdovou účtárnu o vyplněném dokumentu** předělané na standardní branding appky (dřív měly zjednodušený vzhled neodpovídající ostatním e-mailům).
- **Kombinovaný měsíční report** – podpora více vlastních e-mailů najednou u „Vlastní e-mail" (dřív jen jeden), modální náhled skutečného seznamu příjemců pro „Vybraná skupina" a „Všichni zaměstnanci".
- **Vyjádření tajemníka u vyhodnocení zkušební doby** – komentář je nově povinný při volbě „Nesouhlasím", podpis vedoucího i tajemníka má stejný formát „Elektronicky podepsáno: jméno, datum" jako u nástupních dokumentů.

### Opravy

- **Skutečná oprava přetékání dlouhého textu v PDF** u všech tří nástupních dokumentů – zalamování textu dřív fungovalo jen mezi slovy; pokud bylo jedno „slovo" (nebo nepřerušený řetězec znaků) samo o sobě širší než sloupec, nemělo se jak zalomit a přeteklo mimo rámeček nebo do sousedního pole. Nově se zalomí i uvnitř takového textu.
- Odstraněno omylem přidané duplicitní pole „Druh práce" z osobního dotazníku (patří jen do čestného prohlášení jako popis pracovní činnosti).
- **Oprava stahování PDF kombinovaného měsíčního reportu** – při delším obsahu (víc řádků, více stránek) selhávalo generování PDF na tomto počítači kvůli lokálnímu omezení Windows, které blokovalo spouštění vlastní staženého prohlížeče Puppeteru (nyní se na Windows použije systémově nainstalovaný Chrome/Edge, na produkci beze změny). Zároveň opravena chybně obarvená poslední stránka PDF (tiskový spád barvy z patičky přes celou zbylou plochu stránky u víc-stránkového obsahu) a pozadí kolem reportu v PDF je nově bílé (dřív bledě zelené na každé stránce) – zelená zůstává jen v patičce.
- **Oprava stavu dokumentu, který nebyl nikdy odeslán a mezitím mu doběhla platnost odkazu** – takový dokument se dřív tvářil jako obyčejné „Nezasláno" (šedě, bez varování), ale při pokusu o odeslání e-mailem ho appka tiše přeskočila jako vypršelý. Nově se rovnou zobrazí jako vypršelý (červeně) a nabídne se u něj „Vygenerovat nové odkazy" stejně jako u dokumentů, které vypršely až po odeslání.
- **Oprava „Nový odkaz"/„Vygenerovat nové odkazy" mylně zobrazujícího dokument jako už odeslaný** – obnovení odkazu dřív ponechávalo v databázi datum předchozího odeslání, takže se nový (ještě neodeslaný) odkaz tvářil jako „Zasláno, čeká na vyplnění" (oranžově). Nově se datum odeslání při obnově odkazu vymaže, takže dokument správně ukazuje „Nezasláno" (šedě), dokud se opravdu neodešle znovu.
- **Sekce „Odeslat odkaz na vybrané dokumenty e-mailem"** po obnově odkazu (jednoho i hromadně u vypršelých) nově automaticky vybere k odeslání jen ten dokument, který se právě obnovil (dřív zůstávaly zaškrtnuté i jiné, s obnovou nesouvisející dokumenty) a okno se k této sekci samo posune i při obnově jednoho dokumentu (dřív jen u hromadné obnovy). Sekce navíc zobrazuje i dokumenty, které ještě vůbec nebyly vygenerovány (šedě, s popiskem), a u vygenerovaných ukazuje stejný přesný a barevně odlišený stav jako sloupec „Nástupní dokumenty".
- **Oprava neaktualizující se ikonky ve sloupci „Nástupní dokumenty"** – obnovení odkazu, reset dat nebo odeslání e-mailu v okně „Dokumenty" se dřív neprojevilo v přehledu Nástupů, dokud se stránka ručně neobnovila. Nově se přehled po každé takové akci sám aktualizuje.
- **PDF ke stažení kombinovaného měsíčního reportu se nově generuje na šířku (landscape)** – tabulky mají víc místa a jsou přehlednější. Šířky sloupců (širší sloupec se jménem) i zákaz dělení řádku a opakování záhlaví tabulky na každé stránce se řeší jen při generování PDF (přímo v Puppeteru), takže se to netýká vzhledu skutečně zasílaných e-mailů – ty zůstávají na původním, ověřeném rozložení, které funguje spolehlivě na malých i velkých obrazovkách ve všech e-mailových klientech. Opravena i buňka „Přidat do kalendáře", která v PDF s užším sloupcem přetékala mimo ohraničení tabulky (text se v PDF nyní zalomí).
- **Oprava e-mailových připomínek k nástupním dokumentům, které se po obnově odkazu už nikdy neposlaly znovu** – všechny tři automatické připomínky (zaměstnanci před vypršením, HR po vypršení, HR na nezaslané) si „už bylo upozorněno" pamatovaly natrvalo podle ID dokumentu, takže po vygenerování nového odkazu (a novém běhu stejného cyklu odeslání/vypršení) by se stejná připomínka podruhé v životě dokumentu už neposlala. Nově se počítání připomínek při každém vygenerování nového odkazu vynuluje.

### Ostatní

- **Automatizace k vyhodnocení zkušební doby je dočasně vypnutá** – bude nově řešena přes jinou aplikaci. Cron endpoint `/api/cron/probation-notifications` na stejném denním spouštění nově hlídá jen vypršení odkazů k vyplnění nástupních dokumentů (viz výše). E-mailové šablony a zbytek logiky k vyhodnocení zkušební doby (finální PDF, vyjádření tajemníka) zůstávají funkční a dál se používají při ručním odeslání, jen se automaticky nezakládají nové pozvánky/připomínky k vyplnění.

Žádná nová databázová migrace není v této verzi potřeba.

---

## Deployment checklist k verzi 0.14.0

- [ ] Žádné nové migrace nejsou potřeba.
- [ ] Ověřit, že se denní cron (`/api/cron/probation-notifications`) spouští dál – nyní zakládá jen připomínky k vypršení odkazů nástupních dokumentů, ne pozvánky ke zkušební době.
- [ ] Vyzkoušet odeslání odkazu k vyplnění, nechat ho vypršet (nebo ručně upravit datum v DB) a ověřit zobrazení upozornění i tlačítko hromadné obnovy.
- [ ] Vygenerovat PDF u všech tří nástupních dokumentů s velmi dlouhým textem (i bez mezer) v libovolném poli a ověřit, že nepřeteče.
- [ ] Odeslat kombinovaný měsíční report na více vlastních e-mailů najednou a ověřit zobrazení náhledu příjemců pro skupinové odeslání.
- [ ] Vyzkoušet vyjádření tajemníka s volbou „Nesouhlasím" bez komentáře – má vyžadovat jeho vyplnění.
- [ ] Stáhnout PDF kombinovaného měsíčního reportu s vyšším počtem řádků (víc stránek) a zkontrolovat, že poslední stránka není celá zbarvená.
- [ ] Ověřit, že Personální oddělení dostane e-mail i na nástupní dokumenty, které ještě nebyly vůbec odeslány (ne jen na vypršelé).
- [ ] Vytvořit dokument, nechat ho 14+ dní neodeslaný, a ověřit, že se zobrazí červeně jako vypršelý (ne šedě jako „Nezasláno").
- [ ] Obnovit odkaz u jednoho dokumentu a ověřit, že se zobrazí šedě jako „Nezasláno" (ne oranžově jako už odeslaný) a že se ikonka v přehledu Nástupů hned změní bez ručního obnovení stránky.
- [ ] Stáhnout PDF kombinovaného měsíčního reportu se sloupcem „Kalendář" a zkontrolovat, že text odkazu na kalendář nepřetéká mimo ohraničení tabulky.
- [ ] Nechat vypršet stejný dokument dvakrát po sobě (odeslat, nechat vypršet, obnovit odkaz, znovu odeslat, znovu nechat vypršet) a ověřit, že HR dostane připomínku i podruhé, ne jen při prvním cyklu.

---

## 0.13.0 – 2026-09-14

### Nové funkce

- **Redesign tří nástupních dokumentů (čestné prohlášení, osobní dotazník, dotazník pro mzdovou agendu)** – obsahová i vizuální restrukturalizace podle skutečné potřeby HR: čestné prohlášení dostalo nové pole „Název pracovní pozice" u praxe, všech 7 sekcí (vojenská služba, neplacené volno, mateřská/rodičovská, trvalá péče o dítě, péče o zdravotně postižené dítě, péče o osobu blízkou, doktorské studium) je nově schované za přepínač Ano/Ne místo vždy zobrazených polí a závěrečná poučka je vizuálně zvýrazněná tučně. Osobní dotazník má přeuspořádanou sekci Základní údaje (rodné příjmení nově povinné, přepínač „jiné příjmení než rodné", rodinný stav přesunut výš), podmíněnou kartu „Povolení k pobytu" jen pro cizí státní příslušníky, nové povinné pole e-mail a přepínač pro odlišnou doručovací adresu, sloučené sekce kontaktů/vzdělání/doplňujících údajů a zrušené mzdové položky (přesunuté jen do dotazníku pro mzdovou agendu). Státní občanství, banka a zdravotní pojišťovna se nově vybírají ze seznamu (s možností „Jiná, vypište") místo volného textu.
- **Přepracovaný generátor PDF pro všechny tři dokumenty** – PDF nově zobrazuje úplně všechna pole formuláře (i prázdná nepovinná, s hodnotou „Nevyplněno"), takže z PDF je vždy jasně vidět, co bylo a co nebylo vyplněné. Sekce v PDF byly sjednoceny přesně podle karet na obrazovce (u osobního dotazníku z cca 13 drobných sekcí na 6 přehledných A–F sekcí s podkartami), D. Osvědčení má zpátky plné znění právních otázek, doručovací adresa se zobrazuje vždy (buď konkrétní adresa, nebo „Shodná s adresou trvalého pobytu") a rodné příjmení se v PDF zobrazí, jen když se skutečně liší od aktuálního.
- **Barva Prahy 6 (#00847C)** na hlavních odesílacích tlačítkách čestného prohlášení, osobního dotazníku, dotazníku pro mzdovou agendu a formuláře praxe, a v barvě načítacího indikátoru vnitřní aplikace.
- **Vizuální rebrand chybových a přístupových stránek** (404, obecná chybová stránka, „Nemáte oprávnění") na nové ilustrace Prahy 6 a přehlednější texty; sjednocený favicon set a manifest pod `/assets/favicons/`.
- **Popisek typu zaměstnanecké změny nově odpovídá skutečnému rozdílu** (např. „Změna příjmení a titulu" místo obecného „Změna jména") a je sjednocený napříč přehledem, filtrem, detailem, historií, statistikami, PDF i e-mailovými reporty (sdílené funkce v `employment-linking.ts`).
- **Vylepšené e-mailové reporty zaměstnaneckých změn** – spolehlivější a čitelnější rozložení tabulky změn na počítači i na mobilu (pevná šířka sloupců, mobilní zalomení bez lámání slov uprostřed), sloupec „Kalendář" jen tam, kde je relevantní (mateřská dovolená), sloupec „Zaměstnanec" ve všech reportech ukazuje osobní číslo pod jménem bez zbytečného opakování ve „Aktuální zařazení".
- **Odkaz „Přidat do kalendáře" zjednodušen na jediný Google Calendar odkaz** u všech jednotlivých řádků (dřív dvě varianty – Google a univerzální .ics) napříč celou appkou; společná .ics příloha pro hromadný import více událostí najednou zůstává beze změny.
- **Ruční tlačítko „Poslat tajemníkovi"** na detailu vyhodnocení zkušební doby – umožní žádost o vyjádření tajemníkovi znovu odeslat (např. při chybě doručení), dokud tajemník své vyjádření sám neodešle.
- **PDF vyhodnocení zkušební doby** – sekce 1.–4. (pracovní výsledky, pracovní chování, sociální chování a spolupráce, dovednosti/znalosti/vlastnosti) i doplňkové poznámky (předčasné ukončení, stanovisko tajemníka při shodě s vedoucím) mají nově ohraničený rámeček stejným stylem jako box doporučení vedoucího/tajemníka.
- Sjednocený název procesu **„Vyhodnocení zkušební doby"** napříč celou appkou (kód, UI texty i dokumentace) – dřív se na řadě míst nekonzistentně používalo kratší „Hodnocení zkušební doby".

### Opravy

- **Kritická oprava odesílání kombinovaného měsíčního reportu** – souběžné zápisy do stejného řádku `MonthlyReport` mohly při odeslání většího množství záznamů shodného měsíce/typu shodit chybu MySQL 1020 („Record has changed since last read"); zápis stavu odeslání je teď jednorázový na konci, ne opakovaně uvnitř `Promise.all`.
- **Oprava hromadného odesílání „Poslat vše" v přehledu dokumentů** – dřív se vyplněné dokumenty posílaly ve více samostatných e-mailech místo jednoho, a do odeslání se chybně počítaly i nevyplněné/rozpracované dokumenty (které lze poslat jen jako odkaz). Nově jde jedním e-mailem jen o vyplněné dokumenty, nevyplněné se posílají jen jednotlivě.
- Oprava PDF hlavičky, kde se u osobního dotazníku a dotazníku pro mzdovou agendu ztrácely tituly před/za jménem v hlavičce, pokud formulář neměl vyplněné příjmení (fallback nebyl zabalený do titulů stejně jako běžná cesta).
- Oprava chybně se zobrazujícího „Odpověď: Nevyplněno" pod čistě popisnou větou bez skutečné otázky (žádost o zaslání mzdy na bankovní účet).
- Dlouhé příjmení se v přehledu Dokumentů už nezobrazuje oříznuté (`truncate` nahrazeno zalomením).
- Název sekce A dotazníku pro mzdovou agendu v PDF opraven na „Základní údaje zaměstnance" podle nadpisu karty na obrazovce.
- Drobné opravy rozložení filtru typu změny (celý popisek se teď v dropdownu nezobrazuje oříznutý) a tabulky Změn (širší sloupce, zalomení místo oříznutí).

Žádná nová databázová migrace ani proměnná prostředí není v této verzi potřeba.

---

## Deployment checklist k verzi 0.13.0

- [ ] Žádné nové migrace, proměnné prostředí ani npm závislosti nejsou potřeba.
- [ ] Vygenerovat PDF u všech tří nástupních dokumentů (i staršího, dříve vyplněného záznamu) a ověřit, že se nezobrazí chyba a že prázdná nepovinná pole ukazují „Nevyplněno".
- [ ] Ověřit, že „Poslat vše" v přehledu Dokumentů pošle vyplněné dokumenty jedním e-mailem a přeskočí nevyplněné.
- [ ] Odeslat kombinovaný měsíční report s více záznamy ve stejném měsíci/typu a ověřit, že neskončí chybou 1020.
- [ ] Zkontrolovat popisek typu změny na přehledu, filtru, detailu i v odeslaném PDF/e-mailovém reportu – má odpovídat reálnému rozdílu (jméno/příjmení/titul vs. pozice/odbor).
- [ ] Na detailu vyhodnocení zkušební doby vyzkoušet tlačítko „Poslat tajemníkovi" a zkontrolovat vygenerované PDF s novými ohraničenými sekcemi.
- [ ] Projít error/404/no-access stránky a favicon po nasazení (nové cesty pod `/assets/favicons/`).

---

## 0.12.0 – 2026-08-27

### Nové funkce

- **Kontaktní údaje u zaměstnaneckých změn** – e-mail zaměstnance a jméno/e-mail vedoucího odboru, s automatickým dohledáním vedoucího podle pozice (stejný mechanismus jako u nástupů/odchodů) i ručním přepsáním nebo vyhledáním v EOS. Zobrazuje se jako nové sloupce „Kontakt" a „Vedoucí" v přehledu Změn a jako samostatná karta na detailu záznamu (v e-mailových reportech se nezobrazuje).
- **Vyhledávání v ručním režimu u odchodu** – po zaškrtnutí „Vyplnit vlastní data" jde nově navíc vyhledat osobu i pozici v EOS/systemizaci (předvyplní jméno/kontakt a pozici/zařazení), pole pak zůstávají volně editovatelná. Dřív bylo vyhledávání dostupné jen při plném výběru zaměstnance z EOS.
- **Sjednocené a spolehlivé vyhledávání osob i pozic** napříč nástupy, odchody i změnami – konzistentní chování s diakritikou i bez ní, okamžité hledání při psaní a plynulé donačítání dalších výsledků při scrollování u velkých seznamů (dřív mohlo v některých dialozích donačítání tiše nefungovat).
- **Oprava návrhu dalšího osobního čísla u nástupů** – počítá se teď správně jen se 4místnou řadou čísel úřadu; 5místná a delší čísla (KITT6 a další organizace) se do návrhu už nepletou. Zobrazují se ale nadále informačně zvlášť, viditelně barevně odlišená.
- **„Nevyužitá osobní čísla"** (dřív „Přeskočená čísla") se teď při každém zobrazení ověřují živě proti aktuálnímu seznamu v EOS i proti evidenci appky, ne jen podle dřív uložené historie – odstraní se tak i čísla, která byla mezitím použita mimo tuto appku.
- Pokud appka eviduje novější osobní číslo, které se ještě neobjevuje v EOS (typicky krátce po zapsání), zobrazí se u něj upozornění „zatím jen v aplikaci, ještě není v EOS".
- **Vyhledávání vedoucího odboru přidáno i do formuláře odchodu** (dřív dostupné jen u nástupů a u zaměstnaneckých změn) – dohledá se automaticky podle pozice, jde přepsat ručně nebo znovu vyhledat v EOS.
- **Tlačítko/odkaz „Přidat do kalendáře"** (Google kalendář i univerzální soubor .ics pro Outlook a Apple Kalendář) u všech e-mailů, kde je po někom vyžadovaná akce k určitému datu: řádky v měsíčních i kombinovaných reportech (nástup, odchod, odchod na mateřskou dovolenou), pozvánky a připomínky k podpisu výstupního listu, pozvánky a připomínky k vyhodnocení zkušební doby. U reportů s více lidmi navíc celý e-mail dostane i jednu souhrnnou přílohu .ics se všemi událostmi najednou pro hromadné přidání do kalendáře.
- Zaměstnanecká změna „Odchod na mateřskou dovolenou" je teď plně zapojená i do Statistik (graf podle typu, PDF export), do e-mailových reportů (filtr typu, sloupec v PDF) a do historie/auditní stopy.

### Opravy

- Formulář Změny: chybová hláška „vyberte alespoň jednu oblast změny" se už neváže na konkrétní zaškrtávátko (dřív zůstávalo červené jen první políčko) a zobrazuje se správně přímo pod datem účinnosti.
- Opravena nespolehlivost vyhledávání zaměstnanců v EOS napříč appkou – chybný interní trik (`q=1`) pro „načíst všechny" ve skutečnosti spouštěl úzký číselný filtr a mohl vracet neúplné výsledky; nahrazeno vlastním parametrem pro skutečné načtení celého seznamu.
- Auditní historie u zaměstnanecké změny teď rozlišuje reálného uživatele od automatizace (cronu) – dřív bylo u vytvoření záznamu vždy uvedeno „Systém", i když ho založil konkrétní člověk.
- Zobrazení „Odchod na mateřskou dovolenou" restylováno na méně výrazný vzhled (sjednoceno se stylem ostatních typů změn) v přehledu, na detailu, v okně propojených záznamů i v e-mailu.
- Drobné sjednocení vzhledu karty „Vedoucí odboru" u formulářů nástupu, odchodu i změny (tlačítko „Obnovit dle pozice" se dřív mohlo vizuálně zúžit vedle delšího popisku).

Tato verze přidává dvě nové databázové migrace: `20260824143351_add_maternity_leave_change_type` (nová hodnota `MATERNITY_LEAVE` v enumu typu zaměstnanecké změny) a `20260827110811_add_employee_change_contact_and_supervisor` (nové sloupce `userEmail`, `supervisorName`, `supervisorEmail` u zaměstnanecké změny). Žádná nová proměnná prostředí není potřeba – nový endpoint `/api/kalendar/ics` je bez přihlášení, stejně jako už dřív existující veřejné odkazy na výstupní listy.

---

## Deployment checklist k verzi 0.12.0

- [ ] **Dvě nové migrace.** Spustit `prisma migrate deploy` (v pořadí `add_maternity_leave_change_type`, `add_employee_change_contact_and_supervisor`), poté `prisma generate` a restart/redeploy aplikace.
- [ ] Žádné nové proměnné prostředí ani npm závislosti nejsou potřeba.
- [ ] Na testovací zaměstnanecké změně ověřit: kontakt (e-mail) a vedoucí odboru (jméno/e-mail, i automatické dohledání podle pozice) se uloží a zobrazí ve sloupcích „Kontakt"/„Vedoucí" v přehledu i na kartě na detailu.
- [ ] U odchodu v režimu „Vyplnit vlastní data" ověřit, že vyhledání osoby i pozice předvyplní pole a jde je dál upravit.
- [ ] Ověřit, že návrh osobního čísla u nástupu ignoruje 5místná speciální čísla a že „Nevyužitá osobní čísla" v popoveru skutečně nejsou obsazená ani v EOS, ani v appce.
- [ ] Otevřít odeslaný report e-mail (kombinovaný i samostatný) a zkontrolovat odkaz „Přidat do kalendáře" u jednotlivých řádků i přiloženou souhrnnou přílohu `.ics`.
- [ ] Zkontrolovat, že se „Odchod na mateřskou dovolenou" správně zobrazuje v grafu a PDF exportu Statistik.

## 0.11.0 – 2026-08-14

### Nové funkce

- **Nové okno "Osoby k podpisu" u výstupního listu** (dřív "Příjemci k podpisu") – samostatný přehled, kdo aktuálně smí a má podepsat daný výstupní list (kdo, kdy dostal pozvánku, případně "v zastoupení za koho"). Doplňuje stávající "Odeslat všem k podpisu", není náhrada. Přidat nového člověka jde i rovnou "v zastoupení" (vybere se zodpovědná osoba/odbor stejně jako u "Odeslat k podpisu v zastoupení") – dostane rovnou ten odlišný e-mail s pozvánkou pro zastoupení.
- **Odebraná osoba se ze seznamu už nemaže, jen se "zruší" a jde ji kdykoliv vrátit.** V okně "Osoby k podpisu" i v "Odeslat všem k podpisu" se odebraný člověk přesune do samostatné části "Zrušení příjemci" s poznámkou, kdy byl zrušen, a tlačítkem "Vrátit" – vrácení mu obnoví právo podepisovat a přijímat připomínky, ale **neposílá se mu znovu pozvánka**. Dokud je někdo zrušený, výstupní list si přes svůj odkaz stále může zobrazit, ale vidí informaci, že byl odebrán jako osoba k podpisu a musí požádat o opětovné přidání.
- **"Odeslat všem k podpisu" má nově dvoufázový postup**: nejdřív jde přidat libovolný počet nových lidí (zaškrtnou se automaticky), a teprve tlačítkem "Odeslat vybraným" se pošle vybrané skupině – ať už poprvé, nebo znovu. U každého, komu už dřív bylo odesláno, je u něj vidět poznámka "Odesláno [datum a čas]".
- **Podpis "zaměstnanec" na veřejném odkaze výstupního listu je teď vázaný na konkrétní osobu** – dřív mohl řádek zaměstnance podepsat kdokoli přihlášený přes Google s povolenou doménou (@praha6.cz/@kitt6.cz), teď musí souhlasit přihlášený e-mail s e-mailem odcházejícího zaměstnance u daného záznamu. Ostatní řádky (vedoucí, signatáři, v zastoupení) se nemění.
- **Přístup k podpisu výstupního listu je teď vázaný na to, jestli je člověk v seznamu osob k podpisu.** Kdo je z tohoto seznamu odebraný (zrušený), nesmí nic ve výstupním listu podepsat – uvidí místo toho informaci, že byl odebrán a má požádat o opětovné přidání. Uživatelé s vyšším oprávněním než běžný USER (HR, IT, READONLY, admin) vidí a mohou podepisovat vždy, bez ohledu na to, jestli jsou v seznamu.
- **Nová verze pozvánky k podpisu přímo pro odcházejícího zaměstnance** – místo obecné "Pozvánky k podpisu výstupního listu" dostane odcházející zaměstnanec (jak při prvním odeslání, tak u automatických připomínek) e-mail v jiném znění: že jeho odchod byl zaevidován, má si vyřídit předání agendy a vrácení majetku a podepsat výstupní list, a že po podpisu všech stran dostane potvrzení a má se dostavit na Personální oddělení pro zápočtový list.
- **Vedoucí odboru je teď vidět přímo v seznamu i detailu odchodu** (dřív jen po otevření výstupního listu) – nový sloupec "Vedoucí" v tabulce Plánované i Skutečné odchody, se stejným stylem jako u Nástupů.
- **Výběr zaměstnance z EOS** (tlačítko "Vybrat ze zaměstnanců") je teď dostupný ve všech dialozích pro přidání osoby k podpisu (Odeslat všem, Odeslat k podpisu, Odeslat k podpisu v zastoupení, Osoby k podpisu, Odeslat PDF) a funguje spolehlivě i na jednoslovné/příjmení-only hledání. Výběr jen předvyplní pole jméno/e-mail k případné úpravě – teprve tlačítkem "Přidat" se člověk skutečně přidá.
- **"Odeslat všem k podpisu" umí nově přidávat lidi i "v zastoupení"** – stejně jako v okně "Osoby k podpisu" jde zaškrtnout "Přidat v zastoupení", vybrat zodpovědnou osobu/odbor a rovnou takto hromadně (spolu s ostatními) odeslat, se správným (odlišným) e-mailem pro zastoupení.
- Nejdůležitější akce u výstupního listu (Odeslat všem k podpisu, Osoby k podpisu, Uložit) mají teď zelené zvýraznění; Uzamknout je nově obyčejné tlačítko. Kliknutí na Uložit teď po úspěšném uložení okno výstupního listu i zavře.
- **Podpis "vedoucí odboru" nahoře v hlavičce a podpis u řádku "předávací protokol" jsou teď propojené** – stačí podepsat kterýkoli z obou (nebo v zastoupení) a druhý se automaticky označí jako podepsaný stejnou osobou; zrušení podpisu na jednom zruší i ten druhý. Dřív bylo potřeba podepisovat obě políčka zvlášť, přestože jde o stejnou osobu a stejný úkon. **Doladění:** propojení směrem od řádku "předávací protokol" nahoru fungovalo nespolehlivě (záviselo na tom, jestli React stihl vyhodnotit vnitřní pomocnou proměnnou dost rychle) – opraveno na spolehlivý způsob, který používá i opačný směr (z hlavičky dolů), takže teď funguje konzistentně oběma směry včetně podpisu i zrušení v zastoupení.
- Na veřejné stránce výstupního listu (`/odchody-public/[token]`) odstraněno duplicitní zobrazení jména zaměstnance hned pod nadpisem "Výstupní list" – celé jméno je stejně vidět v hlavičce dokumentu níže.

### Opravy

- **Kritická oprava: hlavní uložení výstupního listu (tlačítko "Uložit"/"Uzamknout", i automatické doukládání před generováním/odesláním PDF) mazalo uložený seznam osob k podpisu.** Uložení celého formuláře si stavělo vnitřní data znovu od nuly a nezahrnovalo do nich seznam osob k podpisu ani informaci, kdy/kým byl naposledy odeslán – takže i když už bylo někomu prokazatelně odesláno, po prvním kliknutí na "Uložit" se to v datech ztratilo a okno se vrátilo k výchozímu navrhovanému seznamu. Opraveno v obou cestách ukládání (interní i veřejný odkaz pro signatáře) – "Uložit" se teď týká skutečně jen obsahu výstupního listu (podpisy, položky, předávaná agenda, zámek), seznam osob k podpisu a historie odeslání se přenášejí beze změny.
- **Kritická oprava: stejný e-mail ve dvou různých rolích (přímo za sebe a k tomu v zastoupení za jinou osobu/odbor) se pletl dohromady.** Pokud měl někdo v seznamu dvě nezávislé role se stejnou e-mailovou adresou, zrušení nebo úprava jedné role mohla omylem smazat nebo přepsat tu druhou a v okně se zobrazovala jen jedna z nich. Opraveno tak, že se každá role eviduje samostatně podle e-mailu **a** role v zastoupení – přidání, zrušení, vrácení i automatické připomínky teď rozlišují každou roli zvlášť, a za každé jiné zastoupení chodí vlastní e-mail, i když jde o stejnou osobu.
- **Návrh výchozího seznamu (než se poprvé opravdu někomu odešle) se už neukládá jako skutečný seznam.** Dřív, když HR z navrhovaného výchozího seznamu někoho jen odebrala nebo odeslala jen části lidí ještě před prvním skutečným odesláním, uložil se do databáze celý návrh (včetně nikdy neodeslaných lidí, případně jako "zrušení"). Teď se do skutečného, uloženého seznamu dostane vždy jen ten, komu už byla pozvánka opravdu odeslána. Jakmile jednou někomu reálně odejde pozvánka (přes kteroukoli ze tří cest – Odeslat všem, Odeslat k podpisu, Odeslat k podpisu v zastoupení), přestane se při dalším otevření "Odeslat všem k podpisu" nabízet výchozí návrh a zobrazí se rovnou skutečný seznam.
- Opravena duplicita v navrhovaném výchozím seznamu, když je odcházející zaměstnanec zároveň jedna z pevně nastavených kontaktních osob pro podpis (např. ředitel KITT6) – jeho e-mail se v seznamu objevoval dvakrát, což ho kvůli tomu mohlo v zobrazení "ztratit".
- Opravena souběžnost při odesílání více pozvánek najednou tlačítkem "Odeslat vybraným" – souběžné požadavky si mohly navzájem přepsat uložený seznam příjemců a část přidání se ztratila; odesílání je teď sériové a chyba při ukládání seznamu se už nezamlčí (zobrazí se upozornění).
- **"Odeslat všem k podpisu" u výstupního listu si teď skutečně pamatuje naposledy uložený seznam příjemců** – dřív se okno při každém otevření vždy vrátilo k výchozímu navrhovanému seznamu (zaměstnanec + vedoucí + signatáři), takže nešlo poznat, kdo je opravdu uložený a podle koho se řídí automatické připomínky. Okno teď při otevření načte aktuální uložený seznam (včetně toho, kdy a kým byl naposledy potvrzen) a teprve když ještě žádný neexistuje, nabídne výchozí návrh k úpravě. Ke stejnému seznamu se navíc nově automaticky přidá i každý, komu se pošle samostatná pozvánka tlačítkem "Odeslat k podpisu" nebo "Odeslat k podpisu v zastoupení" (dřív se do seznamu, podle kterého jede automatizace, vůbec nedostali) – žádná z těchto akcí zbytek seznamu nemaže, jen do něj přidává. U podpisu v zastoupení se navíc nově eviduje i konkrétní řádek/y, za které daný člověk podepisuje, takže se cílené připomínky i vyhodnocení "už podepsáno" počítají správně i pro lidi přidané v zastoupení, a jejich e-mailové připomínky mají správné znění ("v zastoupení za…"), ne obecné.
- Podpisy (výstupní list i vyhodnocení zkušební doby) se teď snaží dohledat celé jméno s tituly i pro uživatele, kteří nemají titul vyplněný přímo ve svém účtu, přes dohledání podle e-mailu v EOS. **Známé omezení:** tohle pomůže jen zaměstnancům vedeným v EOS Prahy 6 – pro zaměstnance KITT6, kteří v EOS nejsou, správa uživatelů v adminovi zatím neumožňuje tituly editovat, takže u nich se titul u podpisu stále nemusí zobrazit; oprava (editace titulů v adminovi) je naplánovaná.
- **Editace odchodu (ze seznamu Odchodů, z Přehledu i z detailu odchodu) přepisovala ručně uloženého vedoucího odboru čerstvě dohledaným podle pozice.** Formulář při otevření editace nedostával uložené jméno/e-mail (ani pozici/odbor/útvar) vedoucího vůbec předané, takže je viděl jako prázdné a automaticky spustil nové dohledání – i když měl odchod ručně nastaveného jiného vedoucího. Opraveno na všech třech místech; samostatná stránka `/odchody/[id]/editovat` tímto problémem netrpěla.

Tato verze nepřidává žádnou novou databázovou migraci ani proměnnou prostředí (nová data se ukládají do stávajícího JSON pole `ExitChecklist.header`).

---

## Deployment checklist k verzi 0.11.0

- [ ] **Žádná nová migrace.** Stačí nasadit kód a restartovat/redeploy aplikaci.
- [ ] Vyzkoušet na testovacím odchodu okno "Osoby k podpisu" – zobrazení seznamu, zrušení osoby (i s ověřením, že jí pak cron při ručním spuštění s `force=true` už nepošle připomínku), vrácení zrušené osoby zpět (bez nové pozvánky) a přidání nové osoby, včetně "v zastoupení" (dorazí jí pozvánka).
- [ ] Ověřit, že po kliknutí na "Uložit" ve výstupním listu zůstává seznam osob k podpisu i historie odeslání beze změny (dřív se mazaly).
- [ ] Vyzkoušet, že stejná osoba (stejný e-mail) přidaná jednou přímo a jednou v zastoupení funguje jako dvě nezávislé role – zrušení jedné neovlivní druhou a chodí jim oddělené připomínky.
- [ ] Ověřit, že se "Odeslat všem k podpisu" při opětovném otevření vrátí k naposledy uloženému seznamu, ne k výchozímu návrhu – a že návrh, ze kterého se nikomu ještě neodeslalo, se do databáze neukládá.
- [ ] Vyzkoušet podpis zaměstnance na veřejném odkaze pod jiným (i povoleným) účtem, než má odcházející zaměstnanec – řádek by se neměl dát podepsat.
- [ ] Zkontrolovat, že nová verze e-mailu chodí odcházejícímu zaměstnanci (jak při prvním odeslání, tak u připomínky) a "v zastoupení" verze lidem přidaným v zastoupení.
- [ ] Zkontrolovat, že je sloupec "Vedoucí" vidět u Odchodů (Plánované i Skutečné).
- [ ] Vyzkoušet přidání "v zastoupení" přímo v "Odeslat všem k podpisu" (ne jen v "Osoby k podpisu") a hromadné odeslání spolu s ostatními.
- [ ] Podepsat jako vedoucí odboru buď horní podpis, nebo řádek "předávací protokol" – ověřit, že se označí i to druhé políčko (a že zrušení jednoho zruší i druhé).
- [ ] Zkontrolovat veřejný odkaz výstupního listu – jméno zaměstnance by se mělo zobrazovat jen jednou (v hlavičce dokumentu, ne ještě jednou pod nadpisem stránky).

## 0.10.0 – 2026-08-13

### Nové funkce

- **Neuskutečněný odchod** – u plánovaného i skutečného odchodu jde nově tlačítkem "Neuskutečnil se" označit, že zaměstnanec nakonec neodešel (zůstal, přešel na jiné oddělení apod.). Záznam se přesune do nové sekce/záložky "Neuskutečněné" (stejně jako to už funguje u Nástupů), zmizí z aktivních filtrů plánovaných/skutečných odchodů i ze statistik, a jde ho kdykoliv tlačítkem "Vrátit" obnovit zpět tam, kde byl (do plánovaných, nebo do skutečných, pokud už měl vyplněné skutečné datum odchodu) – i opakovaně tam a zpět, vše se zaznamenává do historie záznamu. Důvod zrušení je u odchodu (na rozdíl od nástupu) nepovinný.
- Filtr "Stav" u Odchodů má nově stejné možnosti jako u Nástupů: Plánované, Skutečné, Neuskutečněné a Vše (dřívější volba "Obojí" nahrazena volbou "Vše", která navíc počítá i s neuskutečněnými).
- V okně "Generovat PDF report" jde u Odchodů nově zahrnout i "Neuskutečněné" (dřív bylo jen u Nástupů).
- Statistiky mají novou kartu "Neuskutečněné odchody" (KPI karty, srovnání let, PDF export) a odpovídající novou vlastní metriku pro vlastní přehledy – zrcadlí už existující "Neuskutečněné nástupy".
- V adminovi (správa uživatelů a rolí) se teď u jména zobrazují i tituly před/za jménem, ne jen jméno a příjmení.
- **Barevné rozlišení karet v přehledu Dokumentů** – karta každé osoby je jemně podbarvená podle toho, jestli jde o plánovaný nebo skutečný nástup/odchod (nástupy modře/zeleně, odchody oranžově/červeně, zrušené záznamy šedě).
- **Náhled dokumentu přímo na stránce** – u každého dostupného dokumentu (nástupní dokumenty, vyhodnocení zkušební doby, výstupní list) je nově tlačítko "Náhled", které dokument otevře v okně přímo na stránce, bez nutnosti stahování.
- **Krátká poznámka u každého dokumentu** – pod stavem dokumentu je vidět, na čem dokument je: "Zatím neodesláno", "Odesláno [datum] ([jméno])" (u automatického odeslání cronem místo jména "automaticky"), případně i poslední připomínka, nebo "Vyplněno [datum]".
- **Jeden přepínací tlačítko místo dvou** pro "Rozbalit vše"/"Sbalit vše" v přehledu Dokumentů – vždy je vidět jen ta akce, která reálně přijde v úvahu. Stejné tlačítko nově funguje i na úrovni jednotlivého roku ("Rozbalit měsíce"/"Sbalit měsíce").
- **Nástupy a Odchody jako záložky** v přehledu Dokumentů – místo dlouhého seznamu pod sebou jde mezi nimi přepínat jako mezi dvěma záložkami vedle sebe, s počtem záznamů rovnou na záložce.
- **Filtr "Stav odeslání"** v přehledu Dokumentů (nevytvořeno/neodesláno/odesláno-nevyplněno/vyplněno) – jde podle něj dohledat, komu se ještě nějaký dokument nebo formulář vůbec neposlal.
- **Indikátor načítání u náhledu dokumentu** – dokud se PDF v okně náhledu nenačte, zobrazí se točící se ikona, aby bylo jasné, že se něco děje.

### Opravy

- Zrušené (neuskutečněné) odchody se už nezapočítávaly správně do statistik – nově se stejně jako u nástupů úplně vyřazují z počtu plánovaných/skutečných odchodů, z aktuálního stavu zaměstnanců i z podílu odchodů během zkušební doby.
- Přehled Dokumentů u odchodů správně rozlišuje, jestli je odchod zrušený (dřív se u odchodů toto vždy tvářilo jako "ne", i když zrušený byl).
- Popisek filtru "Po termínu" u plánovaných odchodů byl zavádějící ("Již odešel / po termínu") u odchodů, které ještě nebyly potvrzené jako skutečné – přejmenováno na "Po termínu, nepotvrzeno".
- Informační okno "Evidováno v odchodech/nástupech" u propojeného záznamu správně píše, že je zrušený zrovna ten odchod (dřív text vždy tvrdil, že jde o zrušený nástup, i když šlo o zrušený odchod).
- U vyhodnocení zkušební doby i u výstupního listu odebráno tlačítko "Otevřít" z přehledu Dokumentů (vedlo na interní správu procesu, ne na náhled) – teď stačí "Náhled".
- **Filtry, vyhledávání a rozbalené roky/měsíce/záložky se už nepamatují při přechodu na jinou stránku** (Nástupy, Odchody, Změny, Dokumenty, Statistiky) – při otevření modálního okna nebo úpravě záznamu na téže stránce se samozřejmě dál drží, ale jakmile se přejde jinam, začíná se od výchozího stavu. Vedlejší efekt: tím zmizely i dvě související chyby, které se předtím objevovaly kvůli tomuto zapamatovávání – chyba hydratace v prohlížeči ("Text content did not match... Server: srpen 2026 Client: červen 2026") a pád stránky Dokumenty ("Cannot read properties of undefined") při starých zapamatovaných filtrech z doby před přidáním filtru "Stav odeslání".
- Opravena nefunkční statická (sticky) viditelnost sloupce "Zaměstnanec" při horizontálním scrollování u Odchodů (tabulka měla zdvojený scrollovací kontejner) – funguje teď stejně jako u Nástupů a Změn, včetně mobilu.
- **Dialogy se po otevření už neotevírají scrollnuté v polovině – a nadpis s křížkem na zavření se už neposouvá pryč při scrollování obsahu.** Šlo o skutečnou strukturální chybu ve 12 formulářových dialozích napříč aplikací (zakládání/úprava nástupu a odchodu na Nástupech, Odchodech i na Přehledu, zakládání/úprava změny na Změnách): scrollovala se rovnou celá karta dialogu včetně nadpisu, místo aby zůstal nadpis pevně nahoře a scrolloval se jen obsah formuláře. Opraveno ve třech krocích: (1) obecně se ve všech dialozích vypnulo výchozí přeskočení focusu na první pole, které prohlížeč posouvalo do zobrazení, (2) u odchodu navíc formulář sám o sobě po otevření natvrdo přesouval focus na pole "Datum podání výpovědi" uprostřed formuláře – toto automatické přeskočení focusu se u odchodu úplně zrušilo, (3) u zmíněných 12 dialogů se nadpis oddělil od scrollovatelného obsahu (stejný vzor jako už dřív fungoval u výstupního listu nebo "Odeslat všem k podpisu").
- **Zavírání kliknutím vedle dialogu vypnuto v podstatě ve všech modálních oknech v celé aplikaci** – včetně rychlého zakládání/potvrzování nástupu a odchodu z Přehledu (kalendáře), náhledu PDF v Dokumentech, a dalších desítek dialogů na detailech nástupu/odchodu/změny (mazání, vrácení do plánovaných, potvrzení), ne jen u hlavních formulářů jako dosud – zavřít jde jen tlačítkem, takže se rozdělaná práce nebo pozice v seznamu už neztratí omylem.
- **Změny: dialogy "Přidat/Upravit změnu" nezešednou pozadí** – měly omylem nastavený nemodální režim (na rozdíl od Nástupů/Odchodů), takže šlo klikat i psát mimo otevřený dialog a pozadí se netmavilo. Sjednoceno se stejným chováním jako u Nástupů/Odchodů.
- Tlačítka "Stáhnout vše" a "Poslat vše" v přehledu Dokumentů jsou nově bílá, aby byla dobře vidět i na podbarvené kartě osoby.
- **"Odeslat všem k podpisu" u výstupního listu si teď skutečně pamatuje naposledy uložený seznam příjemců** – dřív se okno při každém otevření vždy vrátilo k výchozímu navrhovanému seznamu (zaměstnanec + vedoucí + signatáři), takže nešlo poznat, kdo je opravdu uložený a podle koho se řídí automatické připomínky. Okno teď při otevření načte aktuální uložený seznam (včetně toho, kdy a kým byl naposledy potvrzen) a teprve když ještě žádný neexistuje, nabídne výchozí návrh k úpravě. Ke stejnému seznamu se navíc nově automaticky přidá i každý, komu se pošle samostatná pozvánka tlačítkem "Odeslat k podpisu" nebo "Odeslat k podpisu v zastoupení" (dřív se do seznamu, podle kterého jede automatizace, vůbec nedostali) – žádná z těchto akcí zbytek seznamu nemaže, jen do něj přidává. U podpisu v zastoupení se navíc nově eviduje i konkrétní řádek/y, za které daný člověk podepisuje, takže se cílené připomínky i vyhodnocení "už podepsáno" počítají správně i pro lidi přidané v zastoupení, a jejich e-mailové připomínky mají správné znění ("v zastoupení za…"), ne obecné. Přidání dalšího příjemce (v okně "Odeslat všem" i v obou dialozích pro jednotlivé pozvánky a v "Odeslat PDF") jde nově i tlačítkem "Vybrat ze zaměstnanců" místo ručního vypisování jména a e-mailu.
- **Podpis "zaměstnanec" na veřejném odkaze výstupního listu je teď vázaný na konkrétní osobu** – dřív mohl řádek zaměstnance podepsat kdokoli přihlášený přes Google s povolenou doménou (@praha6.cz/@kitt6.cz), teď musí souhlasit přihlášený e-mail s e-mailem odcházejícího zaměstnance u daného záznamu. Ostatní řádky (vedoucí, signatáři, v zastoupení) se nemění.
- **Nová verze pozvánky k podpisu přímo pro odcházejícího zaměstnance** – místo obecné "Pozvánky k podpisu výstupního listu" dostane odcházející zaměstnanec (jak při prvním odeslání, tak u automatických připomínek) e-mail v jiném znění: že jeho odchod byl zaevidován, má si vyřídit předání agendy a vrácení majetku a podepsat výstupní list, a že po podpisu všech stran dostane potvrzení a má se dostavit na Personální oddělení pro zápočtový list.
- **Vedoucí odboru je teď vidět přímo v detailu odchodu** (dřív jen po otevření výstupního listu).

Tato verze přidává novou databázovou migraci (`add_offboarding_cancellation` – nová hodnota stavu `CANCELLED` a pole `cancelledAt`/`cancelledBy`/`cancelReason` u odchodu), žádnou novou proměnnou prostředí.

---

## Deployment checklist k verzi 0.10.0

- [ ] **Nová migrace.** Před nasazením spustit `npx prisma migrate deploy` (nebo ekvivalent v CI/CD), teprve pak nasadit kód.
- [ ] Po nasazení zkusit otevřít "Přidat plánovaný/skutečný nástup/odchod" (na Nástupech, Odchodech i z Přehledu) a "Přidat/Upravit změnu" – ověřit, že se dialog otevře odshora, nadpis se zavíracím křížkem zůstane při scrollování nahoře a kliknutí mimo dialog ho nezavře.
- [ ] Ověřit, že se u "Přidat/Upravit změnu" pozadí za dialogem ztmaví (dřív se u těchto dvou dialogů netmavilo).
- [ ] Zkusit přehled Dokumentů: záložky Nástupy/Odchody, filtr "Stav odeslání", náhled dokumentu a hromadné "Stáhnout vše"/"Poslat vše".
- [ ] Vyzkoušet u testovacího plánovaného i skutečného odchodu tlačítko "Neuskutečnil se" (bez i s vyplněným důvodem) a ověřit přesun do záložky "Neuskutečněné" i zpětné "Vrátit" – včetně opakovaného cyklu tam a zpět.
- [ ] Ověřit, že se neuskutečněný odchod nezapočítává do KPI karet ve Statistikách a objeví se nová karta "Neuskutečněné odchody".
- [ ] Zkontrolovat v adminovi, že se uživatelům s vyplněným titulem zobrazuje titul u jména.

## 0.9.0 – 2026-08-12

### Nové funkce

- **Historie i pro vyhodnocení zkušební doby** – v přehledu Dokumentů má teď tlačítko "Historie" i vyhodnocení zkušební doby, stejně jako to dřív měly jen nástupní dokumenty a výstupní list.
- **Hromadné stažení/odeslání dokumentů jedné osoby** – v přehledu Dokumentů po rozkliknutí konkrétního člověka jde tlačítkem stáhnout najednou všechny jeho dostupné dokumenty, nebo je všechny najednou poslat na jeden zadaný e-mail.
- **"Rozbalit vše" / "Sbalit vše"** u Nástupů a Odchodů v přehledu Dokumentů – rychlé rozbalení nebo sbalení všech roků a měsíců v dané sekci najednou.
- **Seznam nepodepsaných v souhrnné upomínce pro HR** – e-mail s upomínkou na blížící se konec pracovního poměru (30/14/7/3/2/1 den) teď u odchodů, kde už HR aspoň jednou odeslala "Odeslat všem k podpisu", obsahuje i konkrétní seznam jmen a e-mailů, kdo přesně ještě nepodepsal – nejen obecnou informaci, že list není hotový. Zapisuje se i do historie výstupního listu.

### Opravy

- Opraveno nefunkční scrollování myší v okně "Smazané záznamy".
- Vyhledávání v přehledu Dokumentů teď nalezenou osobu i s jejími dokumenty rovnou zobrazí, i když je "schovaná" v jinak sbaleném roku/měsíci – dřív bylo potřeba k ní ručně proklikat.
- Sekce v postranním menu nad Dokumenty přejmenována ze "Systém" na "Nástroje" (obsahuje Dokumenty, Statistiky, Nastavení).
- Opravena produkční chyba buildu `ESLint: Error while loading rule 'tailwindcss/enforces-negative-arbitrary-values': Could not resolve tailwindcss` – `tailwindcss` a `eslint-plugin-tailwindcss` byly jen mezi vývojářskými závislostmi, přesunuty mezi běžné závislosti, aby byly k dispozici i při produkčním buildu.

Tato verze nepřidává žádnou novou databázovou migraci ani proměnnou prostředí.

---

## Deployment checklist k verzi 0.9.0

- [ ] **Žádná nová migrace.** Stačí nasadit kód a restartovat/redeploy aplikaci.
- [ ] Před buildem spustit `pnpm install` (ne jen `--prod`), aby se přesun `tailwindcss`/`eslint-plugin-tailwindcss` v `package.json` promítl i do `pnpm-lock.yaml` na serveru.
- [ ] Po nasazení zkusit produkční build (`pnpm run build`) a ověřit, že už nepadá na chybě `Could not resolve tailwindcss`.

## 0.8.0 – 2026-08-12

### Nové funkce

- **Cron pro odchody nově sleduje plánované, ne skutečné odchody** – dokud je odchod jen plánovaný (`plannedEnd`, bez vyplněného `actualEnd`), automatizace kolem výstupního listu (souhrnná i cílená připomínka k podpisu) běží. Jakmile se odchod potvrdí jako skutečný, cron ho od té chvíle úplně přeskočí – opačná logika než u nástupů/zkušební doby.
- **Zapamatovaná skupina příjemců k podpisu výstupního listu** – při každém kliknutí na "Odeslat všem k podpisu" se aktuální (po úpravách) skupina lidí uloží u daného odchodu (`ExitChecklist.header.signatureRecipients`) a nahradí předchozí. Cílené cronové připomínky (14/7/3/2/1 den před koncem) se od té chvíle vždy počítají podle této uložené skupiny a posílají jen těm, kdo ještě nepodepsali – skupina se tak může lišit odchod od odchodu a lze ji kdykoliv upravit (přidat/odebrat příjemce) novým odesláním.
- **Tituly ve jménech a podpisech** – sdílené funkce pro sestavení celého jména (e-maily, PDF, reporty) nově vkládají čárku před titul za jménem ("Jan Novák, MBA" místo "Jan Novák MBA"). Klikací podpisy (výstupní list, vyhodnocení zkušební doby, vyjádření tajemníka) nově dotahují titul před/za jménem přihlášeného uživatele z jeho profilu, místo holého jména bez titulů.
- **Vážený pane tajemníku** – e-mail se žádostí o vyjádření zaslaný tajemníkovi nově oslovuje jménem ("Vážený pane tajemníku, [jméno],") místo obecného "Dobrý den".
- **Staticky viditelný sloupec "Zaměstnanec"** v tabulkách nástupů, odchodů i zaměstnaneckých změn – při horizontálním scrollování na akční tlačítka zůstává jméno zaměstnance vždy vidět.

### Opravy

- Formuláře nástupu a odchodu už neztrácí rozepsaná data při náhodném kliknutí mimo dialog – zavírání dialogu kliknutím na pozadí je vypnuté, zavřít lze jen tlačítkem.
- Opraveno chybné automatické zobrazení vyhodnocení pro tajemníka i v případě, kdy shodou okolností sedí jen e-mail, ale ne jméno – nově se ověřuje shoda e-mailu **i** jména. Případ, kdy je vedoucí odboru zároveň tajemníkem, se nadále vyhodnocuje jen jednou (žádné zdvojené schvalování ani e-mail navíc).
- "Tajemník" jako název funkce zůstává v e-mailech vždy v mužském tvaru ("tajemník se vyjádřil") bez ohledu na jméno konkrétní osoby – narozdíl od "vedoucí", kde se tvar řídí rodem konkrétní osoby.
- Sjednoceno pojmenování "Vedoucí odboru" (dřív na jednom místě formuláře odchodu a v dokumentaci ještě "Vedoucí oddělení").
- GitHub Actions "Mail Worker" už nepadá na e-mailu, který se jen dočasně nepodařilo odeslat a bude automaticky zopakován – workflow nově hlídá jen definitivně selhané joby (po vyčerpání všech pokusů), ne každý jednotlivý neúspěšný pokus.

Tato verze nepřidává žádnou novou databázovou migraci – nové pole `signatureRecipients` využívá existující flexibilní `Json` sloupec `ExitChecklist.header` (stejný vzor jako `handoverRecipients`).

---

## Deployment checklist k verzi 0.8.0

- [ ] **Žádná nová migrace.** Stačí nasadit kód a restartovat/redeploy aplikaci.
- [ ] Žádné nové proměnné prostředí ani npm závislosti nejsou potřeba.
- [ ] Po nasazení ověřit na jednom testovacím **plánovaném** odchodu (bez `actualEnd`): cron (`/api/cron/offboarding-notifications?force=true`) vytvoří upomínku; jakmile se doplní `actualEnd`, stejný cron už žádnou novou upomínku nevytvoří.
- [ ] V dialogu "Odeslat všem k podpisu" ověřit, že po odebrání/přidání příjemce a opětovném odeslání se v `ExitChecklist.header.signatureRecipients` uloží přesně nový seznam.
- [ ] Ověřit, že uživatel s vyplněnými tituly v profilu (`User.titleBefore`/`titleAfter`) má tituly (s čárkou před titulem za jménem) v podpisu i navazujícím e-mailu.

## 0.7.0 – 2026-08-10

### Nové funkce

- **Upozornění vedoucímu po vyjádření tajemníka** – jakmile tajemník úřadu dokončí své vyjádření k vyhodnocení zkušební doby, dostane nadřízený (ten, kdo formulář vyplnil), e-mailem informaci, že se tajemník vyjádřil a jestli souhlasí, nebo nesouhlasí, **včetně finálního podepsaného PDF v příloze** (stejně jako dostává HR). Dosud tato notifikace neexistovala.
- **Přehlednější PDF vyhodnocení zkušební doby** – doporučení vedoucího odboru a (je-li potřeba) vyjádření tajemníka jsou nově každé ve vlastním ohraničeném rámečku s podpisem vpravo, místo souvislého textu pod sebou. Pokud se rámeček nevejde na stránku, na pokračovací stránce se už neopakuje nadpis „Vyhodnocení zkušební doby“ – jen samotný rámeček, aby zbylo víc místa.
- **Kompletní hlavička u formuláře pro tajemníka** – veřejná stránka, na které se tajemník vyjadřuje, nově nahoře zobrazuje celý kontext (zaměstnanec, osobní číslo, odbor/oddělení, pracovní poměr od, pozice, konec zkušební doby, hodnotitel/vedoucí odboru) a jasně odděluje vyplněné hodnocení vedoucího (ohraničená needitovatelná sekce „Vyjádření k vyhodnocení vedoucího odboru k pokračování pracovního poměru“, včetně jeho podpisu) od vlastního vyjádření tajemníka, aby bylo jednoznačné, co kdo vyplnil.
- **Sjednocený řádek „Vedoucí“ ve všech e-mailech k vyhodnocení zkušební doby** – e-mail s PDF pro HR a žádost o vyjádření zaslaná tajemníkovi nově obsahují stejný řádek se jménem a e-mailem vedoucího jako pozvánka, připomínka a upomínka HR (tam už byl).
- **Finální e-mail HR po vyjádření tajemníka** ukazuje obě stanoviska najednou – doporučení vedoucího (ANO/NE) i vyjádření tajemníka (souhlasí/nesouhlasí) – v textu zprávy, ne jen v příloze PDF.
- **Gramaticky správný rod v e-mailech** – tam, kde je k dispozici konkrétní jméno vedoucího nebo tajemníka, se tvary jako „vyplnil/vyplnila“, „doporučil/doporučila“, „vyjádřil/vyjádřila“ volí podle rodu odhadnutého z příjmení (typická česká ženská příjmení na „-á“). Bez jména zůstává obecný tvar „vyplnil(a)“.
- **Přejmenované dlaždice v detailu vyhodnocení** (interní správa u nástupu) – „Hodnotitel / podpis“ → „Vedoucí / hodnotitel“, „Stanovisko tajemníka“ → „Vyjádření tajemníka“.

### Opravy

- Text žádosti o vyjádření zaslané tajemníkovi upřesněn na „vedoucí odboru vyplnil(a) formulář…“ (dřív jen „vedoucí“).
- Hláška po odeslání vyjádření tajemníkem nově výslovně říká, že informace šla na Personální oddělení **i** vedoucímu, který formulář vyplnil.
- Tlačítko u vyjádření tajemníka během ukládání/odesílání zobrazuje „Ukládám a odesílám…“ stejně jako formulář vedoucího (dřív jen „Odesílám…“).
- E-mail s PDF pro HR po finálním vyplnění/vyjádření tajemníka/revizi už neříká zavádějící „Personální oddělení vám zasílá…“ (HR je přece sám příjemce) – místo toho jasně uvádí, kdo formulář vyplnil (vedoucí, nebo tajemník).
- V ohraničených rámečcích v PDF (doporučení vedoucího, vyjádření tajemníka) opravena nedostatečná mezera pod nadpisem, chybějící mezera před „Důvod“/„Komentář“ a přetékající text u poznámky o elektronickém podpisu (dřív se nezalamoval a mohl přesahovat mimo rámeček i stránku).

Tato verze nepřidává žádnou novou databázovou migraci – jde jen o úpravy e-mailů, PDF a UI.

---

## Deployment checklist k verzi 0.7.0

- [ ] **Žádná nová migrace.** Stačí nasadit kód a restartovat/redeploy aplikaci.
- [ ] Žádné nové proměnné prostředí ani npm závislosti nejsou potřeba.
- [ ] Po nasazení ověřit na jednom testovacím nástupu s vyjádřením tajemníka:
  - PDF má doporučení vedoucího a vyjádření tajemníka v ohraničených rámečcích s podpisem, text se nikde nepřekrývá ani nepřesahuje,
  - e-mail s PDF pro HR i žádost tajemníkovi obsahují řádek „Vedoucí“ a úvodní text správně říká, kdo formulář vyplnil,
  - po vyplnění tajemníkem dostane HR e-mail s oběma stanovisky a **vedoucí** dostane samostatný e-mail o vyjádření tajemníka i s PDF v příloze,
  - v detailu vyhodnocení (interní správa u nástupu) se dlaždice jmenují „Vedoucí / hodnotitel“ a „Vyjádření tajemníka“.

## 0.6.0 – 2026-08-10

### Nové funkce

- **Vedoucí odboru u odchodu** – automaticky se dohledává podle čísla funkce (stejný mechanismus jako u nástupu), ve formuláři odchodu jde ručně přepsat nebo znovu dohledat tlačítkem "Obnovit dle pozice". Výstupní list (exit checklist) si při založení vedoucího automaticky přebírá z tohoto pole, místo aby zůstával prázdný.
- **PDF v e-mailu HR o dokončení výstupního listu** – jakmile podepíšou zaměstnanec, vedoucí i vydávající, e-mail HR o dokončení teď obsahuje rovnou podepsané PDF v příloze (dřív jen odkaz).
- **Informační e-mail odcházejícímu zaměstnanci** – po dokončení výstupního listu automaticky dostane e-mail, že je podepsaný a má se dostavit na Personální oddělení pro zápočtový list.
- **Cílené připomínky k podpisu výstupního listu** – nový cron mechanismus (30/14/7/3/2/1 den před koncem) posílá připomínku přímo tomu, kdo ještě nepodepsal (zaměstnanci nebo vedoucímu) – ale jen tomu, komu HR pozvánku k podpisu už dříve skutečně odeslala.
- **Rozšířená souhrnná upomínka pro HR** – existující upomínka (dřív 30/14/7/3 dny) nově běží i na 2 a 1 den před koncem a text se liší podle toho, jestli už vůbec byla odeslána pozvánka k podpisu ("nutno odeslat pozvánku" vs. "list stále čeká na podpis").
- **Pozice ve výstupním listu** – v hlavičce výstupního listu (interní zobrazení) přibyl název pozice a číslo funkce zaměstnance.

### Opravy

- Odstraněno zbytečné potvrzovací okénko při výběru zaměstnance z EOS ve formuláři odchodu – klik na osobu ji rovnou vybere.
- Opravena chyba "controlled/uncontrolled input" ve formuláři odchodu (chybějící výchozí hodnoty u nových polí vedoucího).
- `getOrCreateChecklist` je teď odolný vůči souběhu dvou současných požadavků (dřív mohl spadnout na unique constraint, když se výstupní list zakládal poprvé).
- Sjednocena velikost ikony fajfky u tlačítek "Podepsat"/"Podepsat v zastoupení" napříč výstupním listem (chyběla třída `shrink-0`, ikona se v užších tlačítkách mohla vizuálně zmenšit).

---

## Deployment checklist k verzi 0.6.0

### DEV

- [ ] Migrace `prisma migrate deploy` už byla na DEV aplikovaná – zkontrolovat, že je vše v pořádku (`prisma migrate status` by mělo hlásit "up to date", `/odchody` i výstupní listy fungují). Pokud by se přesto něco neshodovalo, lze `prisma migrate deploy` bez obav spustit znovu.

### PRODUKCE

- [ ] **Musí se nasadit** – spustit `prisma migrate status`, ověřit skutečný stav a pak `prisma migrate deploy`. Nové migrace od poslední produkční verze (celkem 4):
  - `20260805110209_add_tajemnik_review`
  - `20260805170857_add_tajemnik_override`
  - `20260805215217_remove_tajemnik_override_columns`
  - `20260810111116_add_offboarding_supervisor`
- [ ] Po migraci spustit `prisma generate` a restartovat/redeploy aplikaci, ať běží s aktuálním Prisma Clientem.
- [ ] Žádné nové proměnné prostředí ani npm závislosti nejsou potřeba.
- [ ] Po nasazení ručně ověřit na jednom testovacím odchodu:
  - auto-vyplnění vedoucího ve formuláři odchodu,
  - založení výstupního listu (vedoucí se do něj přenese automaticky),
  - dokončení výstupního listu (PDF v e-mailu HR, informační e-mail zaměstnanci),
  - cron `offboarding-notifications` doběhne bez chyby (ideálně ručně přes `?force=true`).

## 0.5.0 – 2026-08-06

### Nové funkce

- **Vyjádření tajemníka u vyhodnocení zkušební doby** – pokud vedoucí, který vyplňuje vyhodnocení, není zároveň tajemník úřadu, po jeho odeslání se automaticky odešle e-mail s PDF a odkazem i tajemníkovi. Ten na stejném odkaze doplní souhlas/nesouhlas, komentář a podpis; teprve poté jde finální PDF s oběma stanovisky na Personální oddělení.
  - Pokud je vedoucí sám tajemníkem (podle EOS), nebo jde o nástup přímo na pozici tajemníka (vedoucím je pak starosta), druhá fáze se automaticky přeskočí – žádná extra otázka ani e-mail navíc.
  - Tajemníka lze pro testovací/přechodné účely ručně přepsat (jméno + e-mail) přímo v dokumentech u vyhodnocení zkušební doby, vedle údajů o vedoucím. Nastavení je globální – platí okamžitě pro všechny nástupy (aktuální i plánované), dokud se znovu nevrátí na automatické dohledávání z EOS.
  - HR může po odemknutí vyplněného formuláře upravit i stanovisko tajemníka (souhlas/nesouhlas, komentář) – podpis a čas podpisu tajemníka zůstávají zachované, změna se zapíše do historie.
- **Přehlednější "Stav procesu" a "Detail vyhodnocení"** – u nástupů s tajemníkem přibyly kroky "Odesláno tajemníkovi a HR", "Vyjádření tajemníka" a "Odesláno Personálnímu oddělení (finální)". Dlaždice s detaily (doporučení, hodnotitel, stanovisko tajemníka, zaslání/úpravy) mají sjednocený scroll, takže se delší obsah (komentáře) nezalamuje mimo dlaždici.

### Opravy

- Formulář k vyhodnocení zkušební doby už při ukládání/odesílání nedoplňuje jako "hodnotitele" automaticky e-mail aktuálně přihlášeného uživatele, pokud nic jiného není vyplněné.
- Po odeslání formuláře veřejným odkazem už původní vedoucí znovu neuvidí obsah vyhodnocení ani rozpracovanou sekci pro tajemníka – zobrazí se mu jen potvrzení o odeslání.

---

## Deployment checklist k verzi 0.5.0

- [ ] **Databázová migrace** – spustit `prisma migrate deploy`. Přidává se pole `tajemnikRequired` a hodnoty enumu `TAJEMNIK_REVIEW_SENT`/`TAJEMNIK_REVIEWED` (`20260805110209_add_tajemnik_review`), dále dočasná pole `tajemnikOverrideName`/`tajemnikOverrideEmail` (`20260805170857_add_tajemnik_override`) a jejich následné odstranění po přechodu na globální nastavení přes `SystemSettings` (`20260805215217_remove_tajemnik_override_columns`). Všechny tři migrace se aplikují v tomto pořadí najednou.
- [ ] Žádné nové proměnné prostředí ani npm závislosti – stačí běžný `pnpm install` a `pnpm build`.
- [ ] Po nasazení zkontrolovat na jednom testovacím nástupu, že se vyhodnocení zkušební doby s tajemníkem odešle a zobrazí správně (Stav procesu, Detail vyhodnocení, e-mail tajemníkovi).

## 0.4.0 – 2026-08-03

### Nové funkce

- **Upomínky na blížící se konec pracovního poměru** – nový cron (`offboarding-notifications`) posílá HR upozornění 30/14/7/3 dní před koncem, pokud výstupní list ještě není hotový; na stránce výstupního listu se navíc zobrazí barevný banner (žlutý/červený podle blízkosti termínu).
- **Kombinovaný měsíční report e-mailem** – nové tlačítko „Zaslat měsíční report" (nástupy/odchody/změny) nahrazuje tři oddělené staré reporty jedním sjednoceným e-mailem s adaptivním předmětem a texty podle obsahu.
- **Historie smazaných záznamů** – u nástupů, odchodů i změn nové tlačítko „Smazané záznamy" s možností obnovy.
- **Automatické vyplnění jména** – při prvním přihlášení přes Google se jméno/příjmení nově natáhne z Google profilu; administrátor navíc může jméno ručně doplnit/opravit u každého uživatele.
- **Persistentní rozbalení sekcí** – rozbalené/sbalené roky a měsíce na stránce nástupů se pamatují mezi návštěvami.

### Opravy

- **Oprava pádu přihlášení** – chyba v ověřování relace mohla za určitých okolností shodit přihlášení; nyní je ošetřená a uživatele to neodhlásí.
- Sjednocené popisky role „HR/PO" napříč celou aplikací.
- Cron pro zkušební dobu nově běží tak, aby vždy trefil 8:00 i po přechodu na letní/zimní čas.
- Přeřazená a sjednocená akční tlačítka (Propojit účty, Historie) v tabulkách nástupů/odchodů/změn.

### RBAC / oprávnění

- Sjednocené kontroly oprávnění, skrytá (ne jen znepřístupněná) tlačítka pro úpravy u role READONLY.
- Nová sdílená hláška o chybějícím oprávnění a hezčí chybová stránka místo pádu.

### E-maily

- Kompletní přepracování HTML kombinovaného reportu – opravy zobrazení na mobilu, tmavý režim, sjednocené patičky a popisky u všech tabulek.
- Staré samostatné e-mailové šablony (personální změny, měsíční report) nahrazeny jednou sjednocenou.

### Interní/technické

- Refaktoring filtrů (`use-faceted-filter`, `use-text-filter`) a fronty e-mailů (`mail-queue`).
- Nová hodnota v evidenci historie výstupního listu (`DEADLINE_REMINDER_SENT`) – vyžaduje databázovou migraci.

---

## Deployment checklist k verzi 0.4.0

- [ ] **Databázová migrace** – spustit `prisma migrate deploy` (přidává hodnotu `DEADLINE_REMINDER_SENT` do enumu `ExitChecklistEventAction`, migrace je už vygenerovaná: `20260730131745_add_exit_checklist_deadline_reminder_action`).
- [ ] **Nový GitHub Actions cron** (`offboarding-cron.yml`) – aktivuje se automaticky po pushnutí na `main`. Používá **stejné** secrets jako stávající `probation-cron.yml` (`APP_URL`, `CRON_SECRET`) – pokud jsou už v repu nastavené, není potřeba nic dalšího přidávat.
- [ ] Žádné nové proměnné prostředí (`.env`) ani nové npm závislosti – stačí běžný `pnpm install` a `pnpm build`.
- [ ] Po nasazení zkontrolovat, že nový cron `offboarding-notifications` proběhl bez chyby (log v GitHub Actions).
