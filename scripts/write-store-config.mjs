/**
 * Rebuild store.config.json with European App Store listings.
 *   node scripts/write-store-config.mjs
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const current = JSON.parse(fs.readFileSync(path.join(ROOT, "store.config.json"), "utf8"));

const urls = {
  marketingUrl: "https://doriand752-shirly.github.io/blindboxcloset/",
  supportUrl: "https://doriand752-shirly.github.io/blindboxcloset/support.html",
  privacyPolicyUrl: "https://doriand752-shirly.github.io/blindboxcloset/privacy.html",
};

function listing( partial ) {
  return { ...urls, ...partial };
}

const info = {
  "fr-FR": listing({
    title: "Blind Box Closet - Figurines",
    subtitle: "Garde tes Blind Boxes sur toi",
    promotionalText:
      "Coche ce que tu as, aime tes figurines et suis la communauté. Smiski, Sonny Angel, Labubu et plus.",
    description:
      "Blind Box Closet t’aide à suivre ta collection de figurines blind box, série par série.\n\nCoche ce que tu as, note les doublons à échanger et garde ta wishlist. Tu peux rester invité (collection locale) ou créer un compte pour synchroniser et voir les collections de tes amis.\n\nFONCTIONNALITÉS\n• Toutes les collections : Smiski, Sonny Angel, Labubu, Sanrio, Chiikawa, Molly, et les autres\n• Séries rangées en Main et Extras\n• Progression claire par série et sur l’accueil\n• Choix des collections affichées\n• Possédé, quantité, wishlist, échanges et j’aime\n• Compte optionnel (pseudo + email) et amis\n• Export et import de ta collection\n• Communauté : dernières actualités, figurines les plus aimées et les plus possédées\n• Disponible en plusieurs langues européennes\n\nBlind Box Closet est une application indépendante, non affiliée à Dreams Inc., Pop Mart ni aux autres marques citées. Les noms de marques et de produits appartiennent à leurs propriétaires respectifs.",
    keywords: "blind box,collection,figurine,checklist,wishlist,smiski,hirono,skullpanda,communaute,tracker",
    whatsNew: "Nouveau nom sur l’App Store, langues européennes et note native.",
  }),
  "en-US": listing({
    title: "Blind Box Closet - Figures",
    subtitle: "Your blind boxes, shelved",
    description:
      "Blind Box Closet helps you track your blind box figure collection, series by series.\n\nTick what you own, note duplicates to trade and keep a wishlist. Stay as a guest (local collection) or create an account to sync and view friends’ collections.\n\nFEATURES\n• Every collection: Smiski, Sonny Angel, Labubu, Sanrio, Chiikawa, Molly, and the rest\n• Series organised into Main and Extras\n• Clear progress per series and on the home screen\n• Choose which collections appear on Home\n• Owned, quantity, wishlist, trades and likes\n• Optional account (username + email) and friends\n• Export and import your collection\n• Community: latest activity, most liked and most owned figures\n• Available in several European languages\n\nBlind Box Closet is an independent app, not affiliated with Dreams Inc., Pop Mart or any other brand mentioned. Brand and product names belong to their respective owners.",
    keywords: "blind box,collection,figure,checklist,wishlist,smiski,hirono,skullpanda,community,tracker",
    whatsNew: "New App Store name, European languages and native rating.",
  }),
  "en-GB": listing({
    title: "Blind Box Closet - Figures",
    subtitle: "Your blind boxes, shelved",
    description:
      "Blind Box Closet helps you track your blind box figure collection, series by series.\n\nTick what you own, note duplicates to trade and keep a wishlist. Stay as a guest (local collection) or create an account to sync and view friends’ collections.\n\nFEATURES\n• Every collection: Smiski, Sonny Angel, Labubu, Sanrio, Chiikawa, Molly, and the rest\n• Series organised into Main and Extras\n• Clear progress per series and on the home screen\n• Choose which collections appear on Home\n• Owned, quantity, wishlist, trades and likes\n• Optional account (username + email) and friends\n• Export and import your collection\n• Community: latest activity, most liked and most owned figures\n• Available in several European languages\n\nBlind Box Closet is an independent app, not affiliated with Dreams Inc., Pop Mart or any other brand mentioned. Brand and product names belong to their respective owners.",
    keywords: "blind box,collection,figure,checklist,wishlist,smiski,hirono,skullpanda,community,tracker",
    whatsNew: "New App Store name, European languages and native rating.",
  }),
  "es-ES": listing({
    title: "Blind Box Closet - Figuras",
    subtitle: "Tus blind boxes, siempre cerca",
    description:
      "Blind Box Closet te ayuda a seguir tu colección de figuras blind box, serie a serie.\n\nMarca lo que tienes, anota los duplicados para cambiar y guarda tus me gusta. Puedes seguir como invitado (colección local) o crear una cuenta para sincronizar y ver las colecciones de tus amigos.\n\nFUNCIONES\n• Todas las colecciones: Smiski, Sonny Angel, Labubu, Sanrio, Chiikawa, Molly y las demás\n• Series organizadas en Main y Extras\n• Progreso claro por serie y en el inicio\n• Elige qué colecciones aparecen en Inicio\n• Tengo, cantidad, me gusta e intercambios\n• Cuenta opcional (usuario + email) y amigos\n• Exportar e importar tu colección\n• Comunidad: novedades, figuras más queridas y más poseídas\n• Disponible en varios idiomas europeos\n\nBlind Box Closet es una app independiente, no afiliada a Dreams Inc., Pop Mart ni a las demás marcas citadas. Los nombres de marcas y productos pertenecen a sus respectivos propietarios.",
    keywords: "blind box,coleccion,figura,checklist,wishlist,smiski,hirono,skullpanda,comunidad,tracker",
    whatsNew: "Nuevo nombre en el App Store, idiomas europeos y valoración nativa.",
  }),
  it: listing({
    title: "Blind Box Closet - Figure",
    subtitle: "Le tue blind box, con te",
    description:
      "Blind Box Closet ti aiuta a seguire la tua collezione di figure blind box, serie per serie.\n\nSegna ciò che hai, annota i doppioni da scambiare e tieni i tuoi mi piace. Puoi restare ospite (collezione locale) o creare un account per sincronizzare e vedere le collezioni degli amici.\n\nFUNZIONI\n• Tutte le collezioni: Smiski, Sonny Angel, Labubu, Sanrio, Chiikawa, Molly e le altre\n• Serie organizzate in Main ed Extras\n• Progresso chiaro per serie e in home\n• Scegli quali collezioni mostrare in Home\n• Possedute, quantità, mi piace e scambi\n• Account opzionale (username + email) e amici\n• Esporta e importa la collezione\n• Community: novità, figure più amate e più possedute\n• Disponibile in diverse lingue europee\n\nBlind Box Closet è un’app indipendente, non affiliata a Dreams Inc., Pop Mart o agli altri marchi citati. I nomi di marchi e prodotti appartengono ai rispettivi proprietari.",
    keywords: "blind box,collezione,figura,checklist,wishlist,smiski,hirono,skullpanda,community,tracker",
    whatsNew: "Nuovo nome sull’App Store, lingue europee e valutazione nativa.",
  }),
  "pt-PT": listing({
    title: "Blind Box Closet - Figuras",
    subtitle: "As tuas blind boxes, sempre",
    description:
      "Blind Box Closet ajuda-te a acompanhar a tua coleção de figuras blind box, série a série.\n\nMarca o que tens, aponta os duplicados para troca e guarda os teus gostos. Podes ficar como convidado (coleção local) ou criar uma conta para sincronizar e ver as coleções dos amigos.\n\nFUNCIONALIDADES\n• Todas as coleções: Smiski, Sonny Angel, Labubu, Sanrio, Chiikawa, Molly e as outras\n• Séries organizadas em Main e Extras\n• Progresso claro por série e no início\n• Escolhe que coleções aparecem no Início\n• Tenho, quantidade, gostos e trocas\n• Conta opcional (nome + email) e amigos\n• Exportar e importar a coleção\n• Comunidade: novidades, figuras mais gostadas e mais possuídas\n• Disponível em várias línguas europeias\n\nBlind Box Closet é uma app independente, não afiliada à Dreams Inc., Pop Mart ou às outras marcas citadas. Os nomes de marcas e produtos pertencem aos respetivos proprietários.",
    keywords: "blind box,colecao,figura,checklist,wishlist,smiski,hirono,skullpanda,comunidade,tracker",
    whatsNew: "Novo nome na App Store, línguas europeias e avaliação nativa.",
  }),
  "de-DE": listing({
    title: "Blind Box Closet - Figuren",
    subtitle: "Deine Blind Boxen, immer dabei",
    description:
      "Blind Box Closet hilft dir, deine Blind-Box-Figurensammlung Serie für Serie zu verfolgen.\n\nHake ab, was du besitzt, notiere Doppelte zum Tauschen und behalte deine Likes. Du kannst Gast bleiben (lokale Sammlung) oder ein Konto erstellen, um zu synchronisieren und Sammlungen von Freunden zu sehen.\n\nFUNKTIONEN\n• Alle Sammlungen: Smiski, Sonny Angel, Labubu, Sanrio, Chiikawa, Molly und weitere\n• Serien in Main und Extras\n• Klarer Fortschritt pro Serie und auf der Startseite\n• Wähle, welche Sammlungen auf der Startseite erscheinen\n• Besitz, Menge, Likes und Tausch\n• Optionales Konto (Benutzername + E-Mail) und Freunde\n• Sammlung exportieren und importieren\n• Community: Neuigkeiten, beliebteste und am häufigsten besessene Figuren\n• In mehreren europäischen Sprachen verfügbar\n\nBlind Box Closet ist eine unabhängige App und nicht mit Dreams Inc., Pop Mart oder anderen genannten Marken verbunden. Marken- und Produktnamen gehören ihren jeweiligen Eigentümern.",
    keywords: "blind box,sammlung,figur,checklist,wishlist,smiski,hirono,skullpanda,community,tracker",
    whatsNew: "Neuer App-Store-Name, europäische Sprachen und native Bewertung.",
  }),
  "nl-NL": listing({
    title: "Blind Box Closet - Figuren",
    subtitle: "Jouw blind boxes, altijd mee",
    description:
      "Blind Box Closet helpt je je blind box-figurencollectie serie per serie bij te houden.\n\nVink aan wat je hebt, noteer dubbele om te ruilen en bewaar je likes. Je kunt gast blijven (lokale collectie) of een account maken om te synchroniseren en collecties van vrienden te bekijken.\n\nFUNCTIES\n• Alle collecties: Smiski, Sonny Angel, Labubu, Sanrio, Chiikawa, Molly en de rest\n• Series in Main en Extras\n• Duidelijke voortgang per serie en op home\n• Kies welke collecties op Home verschijnen\n• In bezit, aantal, likes en ruil\n• Optioneel account (gebruikersnaam + e-mail) en vrienden\n• Collectie exporteren en importeren\n• Community: nieuws, meest gelikete en meest bezeten figuren\n• Beschikbaar in meerdere Europese talen\n\nBlind Box Closet is een onafhankelijke app, niet gelieerd aan Dreams Inc., Pop Mart of andere genoemde merken. Merk- en productnamen behoren toe aan hun respectieve eigenaren.",
    keywords: "blind box,collectie,figuur,checklist,wishlist,smiski,hirono,skullpanda,community,tracker",
    whatsNew: "Nieuwe App Store-naam, Europese talen en native beoordeling.",
  }),
  ca: listing({
    title: "Blind Box Closet - Figures",
    subtitle: "Les teves blind boxes, a prop",
    description:
      "Blind Box Closet t’ajuda a seguir la teva col·lecció de figures blind box, sèrie a sèrie.\n\nMarca el que tens, apunta els duplicats per intercanviar i guarda els teus m’agrada. Pots continuar com a convidat (col·lecció local) o crear un compte per sincronitzar i veure les col·leccions dels amics.\n\nFUNCIONS\n• Totes les col·leccions: Smiski, Sonny Angel, Labubu, Sanrio, Chiikawa, Molly i la resta\n• Sèries organitzades en Main i Extras\n• Progrés clar per sèrie i a l’inici\n• Tria quines col·leccions apareixen a Inici\n• En tinc, quantitat, m’agrada i intercanvis\n• Compte opcional (usuari + correu) i amics\n• Exporta i importa la col·lecció\n• Comunitat: novetats, figures més agradades i més posseïdes\n• Disponible en diverses llengües europees\n\nBlind Box Closet és una app independent, no afiliada a Dreams Inc., Pop Mart ni a les altres marques citades. Els noms de marques i productes pertanyen als seus propietaris.",
    keywords: "blind box,colleccio,figura,checklist,wishlist,smiski,hirono,skullpanda,comunitat,tracker",
    whatsNew: "Nou nom a l’App Store, llengües europees i valoració nativa.",
  }),
  hr: listing({
    title: "Blind Box Closet - Figurice",
    subtitle: "Tvoje blind box figure uz tebe",
    description:
      "Blind Box Closet pomaže ti pratiti kolekciju blind box figurica, seriju po seriju.\n\nOznači što imaš, zabilježi duplikate za razmjenu i čuvaj lajkove. Možeš ostati gost (lokalna kolekcija) ili izraditi račun za sinkronizaciju i pregled kolekcija prijatelja.\n\nZNAČAJKE\n• Sve kolekcije: Smiski, Sonny Angel, Labubu, Sanrio, Chiikawa, Molly i ostale\n• Serije u Main i Extras\n• Jasan napredak po seriji i na početnoj\n• Odaberi koje se kolekcije prikazuju\n• Imam, količina, lajkovi i razmjena\n• Opcionalni račun i prijatelji\n• Izvoz i uvoz kolekcije\n• Zajednica: novosti, najlajkanije i najposjedovanije figurice\n• Dostupno na više europskih jezika\n\nBlind Box Closet je neovisna aplikacija, nije povezana s Dreams Inc., Pop Mart ni drugim navedenim markama. Nazivi marki i proizvoda pripadaju njihovim vlasnicima.",
    keywords: "blind box,kolekcija,figurica,checklist,wishlist,smiski,hirono,skullpanda,zajednica",
    whatsNew: "Novo ime na App Storeu, europski jezici i izvorna ocjena.",
  }),
  cs: listing({
    title: "Blind Box Closet - Figurky",
    subtitle: "Tvoje blind box figurky u sebe",
    description:
      "Blind Box Closet ti pomáhá sledovat sbírku figurek blind box, sérii po sérii.\n\nZaškrtni, co máš, poznamenej duplicity na výměnu a ukládej lajky. Můžeš zůstat hostem (místní sbírka) nebo si vytvořit účet pro synchronizaci a prohlížení sbírek přátel.\n\nFUNKCE\n• Všechny sbírky: Smiski, Sonny Angel, Labubu, Sanrio, Chiikawa, Molly a další\n• Série v Main a Extras\n• Jasný postup u každé série i na úvodu\n• Vyber, které sbírky se zobrazí\n• Mám, množství, lajky a výměny\n• Volitelný účet a přátelé\n• Export a import sbírky\n• Komunita: novinky, nejoblíbenější a nejvlastněnější figurky\n• Dostupné ve více evropských jazycích\n\nBlind Box Closet je nezávislá aplikace, která není spojena s Dreams Inc., Pop Mart ani jinými uvedenými značkami. Názvy značek a produktů patří jejich vlastníkům.",
    keywords: "blind box,sbirka,figurka,checklist,wishlist,smiski,hirono,skullpanda,komunita,tracker",
    whatsNew: "Nový název v App Storu, evropské jazyky a nativní hodnocení.",
  }),
  da: listing({
    title: "Blind Box Closet - Figurer",
    subtitle: "Dine blind boxes, altid med",
    description:
      "Blind Box Closet hjælper dig med at følge din samling af blind box-figurer, serie for serie.\n\nSæt kryds ved det, du har, noter dubletter til bytte og gem dine likes. Du kan forblive gæst (lokal samling) eller oprette en konto for at synkronisere og se venners samlinger.\n\nFUNKTIONER\n• Alle samlinger: Smiski, Sonny Angel, Labubu, Sanrio, Chiikawa, Molly og resten\n• Serier i Main og Extras\n• Tydeligt fremskridt pr. serie og på forsiden\n• Vælg hvilke samlinger der vises\n• Ejet, antal, likes og bytte\n• Valgfri konto og venner\n• Eksport og import af samlingen\n• Fællesskab: nyheder, mest likede og mest ejede figurer\n• Tilgængelig på flere europæiske sprog\n\nBlind Box Closet er en uafhængig app, ikke tilknyttet Dreams Inc., Pop Mart eller andre nævnte mærker. Mærke- og produktnavne tilhører deres respektive ejere.",
    keywords: "blind box,samling,figur,checklist,wishlist,smiski,hirono,skullpanda,faellesskab,tracker",
    whatsNew: "Nyt navn i App Store, europæiske sprog og native bedømmelse.",
  }),
  fi: listing({
    title: "Blind Box Closet - Figuurit",
    subtitle: "Blind boxit aina mukanasi",
    description:
      "Blind Box Closet auttaa seuraamaan blind box -figuurikokoelmaasi sarja sarjalta.\n\nMerkitse mitä omistat, kirjaa vaihtokappaleet ja tallenna tykkäykset. Voit jatkaa vieraana (paikallinen kokoelma) tai luoda tilin synkronointia ja kavereiden kokoelmia varten.\n\nOMINAISUUDET\n• Kaikki kokoelmat: Smiski, Sonny Angel, Labubu, Sanrio, Chiikawa, Molly ja muut\n• Sarjat Main- ja Extras-ryhmissä\n• Selkeä edistyminen sarjoittain ja etusivulla\n• Valitse etusivulla näkyvät kokoelmat\n• Omistetut, määrä, tykkäykset ja vaihdot\n• Valinnainen tili ja kaverit\n• Kokoelman vienti ja tuonti\n• Yhteisö: uutiset, tykätyimmät ja omistetuimmat figuurit\n• Saatavilla useilla eurooppalaisilla kielillä\n\nBlind Box Closet on itsenäinen sovellus, joka ei ole sidoksissa Dreams Inc.:iin, Pop Martiin tai muihin mainittuihin brändeihin. Brändi- ja tuotenimet kuuluvat omistajilleen.",
    keywords: "blind box,kokoelma,figuuri,checklist,wishlist,smiski,hirono,skullpanda,yhteiso,tracker",
    whatsNew: "Uusi App Store -nimi, eurooppalaiset kielet ja natiivi arviointi.",
  }),
  el: listing({
    title: "Blind Box Closet - Φιγούρες",
    subtitle: "Τα blind box σου, πάντα μαζί",
    description:
      "Το Blind Box Closet σε βοηθά να παρακολουθείς τη συλλογή φιγούρων blind box, σειρά προς σειρά.\n\nΤσέκαρε όσα έχεις, σημείωσε τα διπλά για ανταλλαγή και κράτα τα likes σου. Μπορείς να μείνεις επισκέπτης (τοπική συλλογή) ή να δημιουργήσεις λογαριασμό για συγχρονισμό και συλλογές φίλων.\n\nΛΕΙΤΟΥΡΓΙΕΣ\n• Όλες οι συλλογές: Smiski, Sonny Angel, Labubu, Sanrio, Chiikawa, Molly και οι υπόλοιπες\n• Σειρές σε Main και Extras\n• Καθαρή πρόοδος ανά σειρά και στην αρχική\n• Επίλεξε ποιες συλλογές εμφανίζονται\n• Κατοχή, ποσότητα, likes και ανταλλαγές\n• Προαιρετικός λογαριασμός και φίλοι\n• Εξαγωγή και εισαγωγή συλλογής\n• Κοινότητα: νέα, πιο αγαπημένες και πιο αποκτημένες φιγούρες\n• Διαθέσιμο σε πολλές ευρωπαϊκές γλώσσες\n\nΤο Blind Box Closet είναι ανεξάρτητη εφαρμογή, χωρίς σχέση με Dreams Inc., Pop Mart ή άλλες αναφερόμενες μάρκες. Τα ονόματα μαρκών και προϊόντων ανήκουν στους κατόχους τους.",
    keywords: "blind box,συλλογη,φιγουρα,checklist,wishlist,smiski,hirono,skullpanda,κοινοτητα",
    whatsNew: "Νέο όνομα στο App Store, ευρωπαϊκές γλώσσες και εγγενής αξιολόγηση.",
  }),
  hu: listing({
    title: "Blind Box Closet - Figurák",
    subtitle: "A blind boxaid mindig veled",
    description:
      "A Blind Box Closet segít követni a blind box figura gyűjteményedet, sorozatról sorozatra.\n\nJelöld, amid van, írd fel a cserére szánt duplikátumokat, és őrizd a kedvenceidet. Maradhatsz vendég (helyi gyűjtemény), vagy fiókot hozhatsz létre a szinkronhoz és a barátok gyűjteményeihez.\n\nFUNKCIÓK\n• Minden gyűjtemény: Smiski, Sonny Angel, Labubu, Sanrio, Chiikawa, Molly és a többi\n• Sorozatok Main és Extras bontásban\n• Átlátható haladás sorozatonként és a kezdőlapon\n• Válaszd ki, mely gyűjtemények jelenjenek meg\n• Megvan, mennyiség, kedvencek és csere\n• Opcionális fiók és barátok\n• Gyűjtemény exportálása és importálása\n• Közösség: hírek, legkedveltebb és legtöbbet birtokolt figurák\n• Több európai nyelven elérhető\n\nA Blind Box Closet független alkalmazás, nem áll kapcsolatban a Dreams Inc., a Pop Mart vagy más említett márkákkal. A márka- és terméknevek a tulajdonosaikéi.",
    keywords: "blind box,gyujtemeny,figura,checklist,wishlist,smiski,hirono,skullpanda,kozosseg",
    whatsNew: "Új App Store név, európai nyelvek és natív értékelés.",
  }),
  no: listing({
    title: "Blind Box Closet - Figurer",
    subtitle: "Blind boxene dine, alltid med",
    description:
      "Blind Box Closet hjelper deg å følge samlingen av blind box-figurer, serie for serie.\n\nKryss av det du har, noter dubletter til bytte og ta vare på likes. Du kan være gjest (lokal samling) eller opprette en konto for synk og venners samlinger.\n\nFUNKSJONER\n• Alle samlinger: Smiski, Sonny Angel, Labubu, Sanrio, Chiikawa, Molly og resten\n• Serier i Main og Extras\n• Tydelig fremgang per serie og på hjem\n• Velg hvilke samlinger som vises\n• Eid, antall, likes og bytte\n• Valgfri konto og venner\n• Eksporter og importer samlingen\n• Fellesskap: nyheter, mest likte og mest eide figurer\n• Tilgjengelig på flere europeiske språk\n\nBlind Box Closet er en uavhengig app, ikke tilknyttet Dreams Inc., Pop Mart eller andre nevnte merker. Merke- og produktnavn tilhører sine eiere.",
    keywords: "blind box,samling,figur,checklist,wishlist,smiski,hirono,skullpanda,fellesskap,tracker",
    whatsNew: "Nytt navn i App Store, europeiske språk og innebygd vurdering.",
  }),
  pl: listing({
    title: "Blind Box Closet - Figurki",
    subtitle: "Twoje blind boxy przy Tobie",
    description:
      "Blind Box Closet pomaga śledzić kolekcję figurek blind box, seria po serii.\n\nZaznacz, co masz, zapisz duplikaty na wymianę i trzymaj polubienia. Możesz zostać gościem (kolekcja lokalna) albo założyć konto, by synchronizować i oglądać kolekcje znajomych.\n\nFUNKCJE\n• Wszystkie kolekcje: Smiski, Sonny Angel, Labubu, Sanrio, Chiikawa, Molly i pozostałe\n• Serie w Main i Extras\n• Czytelny postęp serii i na starcie\n• Wybierz kolekcje widoczne na ekranie głównym\n• Mam, ilość, polubienia i wymiana\n• Opcjonalne konto i znajomi\n• Eksport i import kolekcji\n• Społeczność: nowości, najbardziej lubiane i posiadane figurki\n• Dostępne w kilku językach europejskich\n\nBlind Box Closet to niezależna aplikacja, niepowiązana z Dreams Inc., Pop Mart ani innymi wymienionymi markami. Nazwy marek i produktów należą do ich właścicieli.",
    keywords: "blind box,kolekcja,figurka,checklist,wishlist,smiski,hirono,skullpanda,spolecznosc",
    whatsNew: "Nowa nazwa w App Store, języki europejskie i natywna ocena.",
  }),
  ro: listing({
    title: "Blind Box Closet - Figurine",
    subtitle: "Blind box-urile tale, mereu",
    description:
      "Blind Box Closet te ajută să urmărești colecția de figurine blind box, serie cu serie.\n\nBifează ce ai, notează duplicatele pentru schimb și păstrează like-urile. Poți rămâne invitat (colecție locală) sau crea un cont pentru sincronizare și colecțiile prietenilor.\n\nFUNCȚII\n• Toate colecțiile: Smiski, Sonny Angel, Labubu, Sanrio, Chiikawa, Molly și celelalte\n• Serii în Main și Extras\n• Progres clar pe serie și pe ecranul principal\n• Alege ce colecții apar pe Acasă\n• Deținute, cantitate, like-uri și schimburi\n• Cont opțional și prieteni\n• Export și import colecție\n• Comunitate: noutăți, figurinele cele mai apreciate și deținute\n• Disponibilă în mai multe limbi europene\n\nBlind Box Closet este o aplicație independentă, neafiliată cu Dreams Inc., Pop Mart sau alte mărci menționate. Numele de mărci și produse aparțin proprietarilor lor.",
    keywords: "blind box,colectie,figurina,checklist,wishlist,smiski,hirono,skullpanda,comunitate",
    whatsNew: "Nume nou în App Store, limbi europene și evaluare nativă.",
  }),
  ru: listing({
    title: "Blind Box Closet - Фигурки",
    subtitle: "Твои blind box всегда рядом",
    description:
      "Blind Box Closet помогает вести коллекцию фигурок blind box, серия за серией.\n\nОтмечай, что у тебя есть, записывай дубликаты для обмена и сохраняй лайки. Можно остаться гостем (локальная коллекция) или создать аккаунт для синхронизации и коллекций друзей.\n\nВОЗМОЖНОСТИ\n• Все коллекции: Smiski, Sonny Angel, Labubu, Sanrio, Chiikawa, Molly и другие\n• Серии в Main и Extras\n• Понятный прогресс по серии и на главной\n• Выбор коллекций на главном экране\n• Есть, количество, лайки и обмен\n• Необязательный аккаунт и друзья\n• Экспорт и импорт коллекции\n• Сообщество: новости, самые любимые и самые частые фигурки\n• Доступно на нескольких европейских языках\n\nBlind Box Closet — независимое приложение, не связанное с Dreams Inc., Pop Mart и другими упомянутыми брендами. Названия брендов и продуктов принадлежат их владельцам.",
    keywords: "blind box,коллекция,фигурка,checklist,wishlist,smiski,hirono,skullpanda,сообщество",
    whatsNew: "Новое имя в App Store, европейские языки и системная оценка.",
  }),
  sk: listing({
    title: "Blind Box Closet - Figúrky",
    subtitle: "Tvoje blind boxy vždy pri sebe",
    description:
      "Blind Box Closet ti pomáha sledovať zbierku figúrok blind box, sériu po sérii.\n\nZaškrtni, čo máš, poznač duplicity na výmenu a ukladaj lajky. Môžeš zostať hosťom (miestna zbierka) alebo si vytvoriť účet na synchronizáciu a zbierky priateľov.\n\nFUNKCIE\n• Všetky zbierky: Smiski, Sonny Angel, Labubu, Sanrio, Chiikawa, Molly a ďalšie\n• Série v Main a Extras\n• Jasný postup pri každej sérii aj na úvode\n• Vyber, ktoré zbierky sa zobrazia\n• Mám, množstvo, lajky a výmeny\n• Voliteľný účet a priatelia\n• Export a import zbierky\n• Komunita: novinky, najobľúbenejšie a najvlastnenejšie figúrky\n• Dostupné vo viacerých európskych jazykoch\n\nBlind Box Closet je nezávislá aplikácia, ktorá nie je spojená s Dreams Inc., Pop Mart ani inými uvedenými značkami. Názvy značiek a produktov patria ich vlastníkom.",
    keywords: "blind box,zbierka,figurka,checklist,wishlist,smiski,hirono,skullpanda,komunita,tracker",
    whatsNew: "Nový názov v App Store, európske jazyky a natívne hodnotenie.",
  }),
  "sl-SI": listing({
    title: "Blind Box Closet - Figurice",
    subtitle: "Tvoje blind box figurice",
    description:
      "Blind Box Closet ti pomaga spremljati zbirko figuric blind box, serijo za serijo.\n\nOznači, kaj imaš, zabeleži dvojnike za menjavo in shrani všečke. Lahko ostaneš gost (lokalna zbirka) ali ustvariš račun za sinhronizacijo in zbirke prijateljev.\n\nFUNKCIJE\n• Vse zbirke: Smiski, Sonny Angel, Labubu, Sanrio, Chiikawa, Molly in ostale\n• Serije v Main in Extras\n• Jasen napredek po seriji in na začetku\n• Izberi, katere zbirke so prikazane\n• Imam, količina, všečki in menjave\n• Izbirni račun in prijatelji\n• Izvoz in uvoz zbirke\n• Skupnost: novice, najbolj všečkane in najpogosteje posedovane figurice\n• Na voljo v več evropskih jezikih\n\nBlind Box Closet je neodvisna aplikacija, ki ni povezana z Dreams Inc., Pop Mart ali drugimi omenjenimi znamkami. Imena znamk in izdelkov pripadajo njihovim lastnikom.",
    keywords: "blind box,zbirka,figurica,checklist,wishlist,smiski,hirono,skullpanda,skupnost,tracker",
    whatsNew: "Novo ime v App Store, evropski jeziki in izvorna ocena.",
  }),
  sv: listing({
    title: "Blind Box Closet - Figurer",
    subtitle: "Dina blind boxes, alltid med",
    description:
      "Blind Box Closet hjälper dig att följa din samling av blind box-figurer, serie för serie.\n\nBocka av det du har, anteckna dubbletter för byte och spara dina likes. Du kan vara gäst (lokal samling) eller skapa ett konto för synk och vänners samlingar.\n\nFUNKTIONER\n• Alla samlingar: Smiski, Sonny Angel, Labubu, Sanrio, Chiikawa, Molly och resten\n• Serier i Main och Extras\n• Tydlig progress per serie och på startsidan\n• Välj vilka samlingar som visas\n• Ägd, antal, likes och byte\n• Valfritt konto och vänner\n• Exportera och importera samlingen\n• Community: nyheter, mest gillade och mest ägda figurer\n• Tillgänglig på flera europeiska språk\n\nBlind Box Closet är en oberoende app, inte knuten till Dreams Inc., Pop Mart eller andra nämnda varumärken. Varumärkes- och produktnamn tillhör sina ägare.",
    keywords: "blind box,samling,figur,checklist,wishlist,smiski,hirono,skullpanda,community,tracker",
    whatsNew: "Nytt namn i App Store, europeiska språk och inbyggd betygsättning.",
  }),
  tr: listing({
    title: "Blind Box Closet - Figürler",
    subtitle: "Blind box’ların hep yanında",
    description:
      "Blind Box Closet, blind box figür koleksiyonunu seri seri takip etmene yardım eder.\n\nSahip olduklarını işaretle, takaslık kopyaları not et ve beğenilerini sakla. Misafir kalabilir (yerel koleksiyon) veya senkron ve arkadaş koleksiyonları için hesap açabilirsin.\n\nÖZELLİKLER\n• Tüm koleksiyonlar: Smiski, Sonny Angel, Labubu, Sanrio, Chiikawa, Molly ve diğerleri\n• Seriler Main ve Extras olarak\n• Seri bazında ve ana ekranda net ilerleme\n• Ana ekranda görünecek koleksiyonları seç\n• Sahip olunan, adet, beğeni ve takas\n• İsteğe bağlı hesap ve arkadaşlar\n• Koleksiyon dışa ve içe aktarma\n• Topluluk: yenilikler, en çok beğenilen ve sahip olunan figürler\n• Birçok Avrupa dilinde kullanılabilir\n\nBlind Box Closet bağımsız bir uygulamadır; Dreams Inc., Pop Mart veya adı geçen diğer markalarla bağlantılı değildir. Marka ve ürün adları sahiplerine aittir.",
    keywords: "blind box,koleksiyon,figur,checklist,wishlist,smiski,hirono,skullpanda,topluluk,tracker",
    whatsNew: "App Store’da yeni ad, Avrupa dilleri ve yerel puanlama.",
  }),
  uk: listing({
    title: "Blind Box Closet - Фігурки",
    subtitle: "Твої blind box завжди поруч",
    description:
      "Blind Box Closet допомагає вести колекцію фігурок blind box, серія за серією.\n\nПозначай, що маєш, записуй дублікати для обміну і зберігай вподобання. Можна лишитися гостем (локальна колекція) або створити обліковий запис для синхронізації та колекцій друзів.\n\nМОЖЛИВОСТІ\n• Усі колекції: Smiski, Sonny Angel, Labubu, Sanrio, Chiikawa, Molly та інші\n• Серії в Main та Extras\n• Зрозумілий прогрес за серією і на головній\n• Вибір колекцій на головному екрані\n• Є, кількість, вподобання та обмін\n• Необов’язковий обліковий запис і друзі\n• Експорт та імпорт колекції\n• Спільнота: новини, найулюбленіші та найпоширеніші фігурки\n• Доступно кількома європейськими мовами\n\nBlind Box Closet — незалежний застосунок, не пов’язаний із Dreams Inc., Pop Mart чи іншими згаданими брендами. Назви брендів і продуктів належать їхнім власникам.",
    keywords: "blind box,колекція,фігурка,checklist,wishlist,smiski,hirono,skullpanda,спільнота",
    whatsNew: "Нова назва в App Store, європейські мови та системна оцінка.",
  }),
};

const overflows = [];
function assertLen(label, value, max) {
  if ([...value].length > max) {
    overflows.push(`${label} is ${[...value].length} > ${max}: ${value}`);
  }
}

for (const [locale, item] of Object.entries(info)) {
  assertLen(`${locale} title`, item.title, 30);
  assertLen(`${locale} subtitle`, item.subtitle, 30);
  assertLen(`${locale} keywords`, item.keywords, 100);
}
if (overflows.length) {
  throw new Error(overflows.join("\n"));
}

const next = {
  ...current,
  apple: {
    ...current.apple,
    info,
  },
};

fs.writeFileSync(path.join(ROOT, "store.config.json"), `${JSON.stringify(next, null, 2)}\n`);
console.log(`Wrote ${Object.keys(info).length} store locales`);
for (const [locale, item] of Object.entries(info)) {
  console.log(`${locale}\t${item.title}\t${[...item.title].length}`);
}
