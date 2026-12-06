/* One shared Swedish civil-day schedule: no visit counters or duplicate slots.
 * Sources verified 2026-12-06. Literary translations are our own.
 */
(function(root){
 const isof='https://www.isof.se/folkminnen/amnesomraden/vardagsliv-nu-och-da/goteborgsroster-i-arkivet/fran-mun-till-mun/ordsprak-ordstav-och-talesatt-fran-goteborgsomradet';
 const brillat='https://www.gutenberg.org/cache/epub/22741/pg22741-images.html';
 const proverb=(text,meaning)=>({text,meaning,author:'Svenskt talesätt',work:'Institutet för språk och folkminnen',url:isof});
 const aphorism=(text,number,original)=>({text,original,author:'Jean Anthelme Brillat-Savarin',work:'Physiologie du goût, aforism '+number,url:brillat,translation:true});
 const quotes=[
 {text:'Efter en god middag kan man förlåta vem som helst, till och med sina egna släktingar.',original:'After a good dinner one can forgive anybody, even one’s own relations.',author:'Oscar Wilde',work:'A Woman of No Importance, akt II',url:'https://www.gutenberg.org/files/854/854-h/854-h.htm',translation:true},
 proverb('Borta bra men hemma bäst.','Det är trevligt att resa, men hemma känner man sig allra mest till ro.'),
 aphorism('Säg mig vad du äter, så ska jag säga dig vem du är.','IV','Dis-moi ce que tu manges, je te dirai ce que tu es.'),
 proverb('Först till kvarn får först mala.','Den som kommer först får välja eller bli hjälpt först.'),
 proverb('För litet och för mycket skämmer allt.','Det är ofta bäst med en lagom mängd.'),
 aphorism('Bordet är den enda plats där man aldrig har tråkigt under den första timmen.','VIII',"La table est le seul endroit où l'on ne s'ennuie jamais pendant la première heure."),
 proverb('Tala är silver men tiga är guld.','Ibland är det klokare att lyssna eller vara tyst än att säga något.'),
 {text:'Det finns ingen uppriktigare kärlek än kärleken till mat.',original:'There is no love sincerer than the love of food.',author:'George Bernard Shaw',work:'Man and Superman, akt I',url:'https://www.gutenberg.org/files/3328/3328-h/3328-h.htm',translation:true},
 proverb('Den som gapar över mycket mister ofta hela stycket.','Om man försöker få för mycket kan man förlora det man redan har.'),
 proverb('Som man bäddar får man ligga.','Ens egna val får följder som man själv behöver hantera.'),
 aphorism('Upptäckten av en ny maträtt gör mer för mänsklighetens lycka än upptäckten av en stjärna.','IX',"La découverte d'un mets nouveau fait plus pour le bonheur du genre humain que la découverte d'une étoile."),
 proverb('Bättre en fågel i handen än tio i skogen.','Något säkert och litet kan vara bättre än en stor men osäker möjlighet.'),
 proverb('Det är ingen ko på isen.','Det är ingen fara eller brådska just nu.'),
 aphorism('Att bjuda hem någon är att ta ansvar för den personens välbefinnande under hela besöket.','XX',"Convier quelqu'un, c'est se charger de son bonheur pendant tout le temps qu'il est sous notre toit."),
 proverb('Tomma tunnor skramla mest.','Den som låter mest behöver inte vara den som har mest att säga.'),
 proverb('Ju fler kockar, desto sämre soppa.','När för många försöker bestämma samtidigt kan resultatet bli sämre.'),
 aphorism('Kockens mest oumbärliga egenskap är noggrannhet; den bör också vara gästens.','XVI',"La qualité la plus indispensable du cuisinier est l'exactitude: elle doit être aussi celle du convié."),
 proverb('Lika barn leka bäst.','Människor med liknande intressen brukar trivas tillsammans.'),
 proverb('Bättre fria än fälla.','Vid tvekan är det bättre att inte döma någon för hårt.'),
 proverb('Den som inte vill så får inte skörda.','Man behöver göra en insats för att få ett resultat.'),
 proverb('”Surt”, sa räven om rönnbären.','Man kan låtsas att något är dåligt när man egentligen vill ha det men inte kan få det.')
 ];
 const ownTexts=[
 'Vems tur är det att laga mat? Diskmaskinen avböjer artigt.',
 'Jag skulle bara titta i kylen. Nu har vi haft ett långt samtal.',
 'Inköpslistan är kort. Mina ambitioner i ostdisken är det inte.',
 'En tom lucka i kalendern är också en mycket fin plan.',
 'Jag följer receptet. Ungefär åt samma håll.',
 'Moroten väntar tålmodigt. Det kan inte sägas om alla i köket.',
 'Dagens lilla seger: jag kom ihåg påsen före kassan.',
 'Rester är gårdagens middag med en ny chans att imponera.',
 'Jag har ordning på allt. Bara inte på samma ställe.',
 'En kopp te löser inte allt. Men den kräver åtminstone en paus.',
 'Vitlöken fick huvudrollen. Ingen annan protesterade.',
 'Planen var en snabb middag. Löken ville prata ut först.',
 'Det finns alltid plats för en bra idé. Helst nära kaffet.',
 'Jag är inte sen med maten. Jag bygger upp förväntningarna.',
 'Vem är kökschef idag? Vi tar gärna emot nomineringar.',
 'Kylskåpet har belysning. Min middagsidé behöver fortfarande en.',
 'Potatisen har inga stora planer. Det är ganska inspirerande.',
 'Jag sparade en portion till imorgon. Framtida jag tackar.',
 'Min inre ordningsmänniska har tagit en välförtjänt fikapaus.',
 'En sak i taget. Pastavattnet får börja.',
 'Broccolin kom med goda avsikter och lite för mycket platsbehov.',
 'Dagens budget för perfektion: noll. Dagens budget för omtanke: generös.',
 'Jag letade efter något gott och hittade en bortglömd matlåda. Arkeologi hemma.',
 'Livet får gärna vara kryddigt. Kalendern behöver inte vara det.',
 'Vi behöver ingen röd matta. Ett dukat bord räcker långt.',
 'Brödet blev lite mörkt. Vi kallar det stark personlighet.',
 'Ett litet mellanmål blev ett mycket övertygande argument.',
 'Jag tog fram receptet för inspiration. Sedan tog fantasin över.',
 'Vem trollar fram middagen idag? Applåder räknas som uppmuntran.',
 'Citronen ser sur ut, men bidrar ändå till stämningen.',
 'Idag övar jag på lagom. Osten har inte fått informationen.',
 'Min bästa plan är den som lämnar plats för att ändra sig.',
 'Disken står kvar. Det kallar jag pålitlighet.',
 'En liten lista kan rädda en stor omväg genom butiken.',
 'Soppan behöver puttra. Jag tänker göra likadant en stund.',
 'Det är fint med framförhållning. Därför tänker jag på fikat redan nu.',
 'Kryddhyllan tror på många möjligheter. Jag börjar med salt.',
 'Jag har sänkt kraven och höjt värmen. På spisen, alltså.',
 'Det blev inte som på bilden. Det blev hemma hos oss.',
 'Gurkor har inga möten. Ändå verkar de ha fullt upp med att vara krispiga.',
 'Idag räcker det att middagen blir god och vi får sitta ner.',
 'Vi tar hand om det lilla. Det stora får vänta tills efter maten.'
 ];
 const extras=ownTexts.map((text,i)=>({text,own:true,chef:[0,14,28].includes(i)}));
 const places=['meny','inkop','hemma','kalender','kvitton','installningar'];
 function dayNumber(date){if(!/^\d{4}-\d{2}-\d{2}$/.test(date))throw new Error('Expected Swedish civil date');return Math.floor(Date.parse(date+'T12:00:00Z')/86400000);}
 const mod=(n,m)=>(n%m+m)%m;
 function schedule(date){const day=dayNumber(date),cycle=mod(day-dayNumber('2026-12-07'),21);return {date,day,cycle,featured:quotes[cycle],extras:[0,1].map(i=>({place:i===0?(mod(day,2)?'today-middle':'today-end'):places[mod(day,places.length)],entry:extras[cycle*2+i]}))};}
 const api={quotes,extras,schedule};root.DailyLines=api;if(typeof module!=='undefined')module.exports=api;
})(typeof window!=='undefined'?window:globalThis);
