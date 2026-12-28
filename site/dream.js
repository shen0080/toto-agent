/* Dream decipherer: turns a described dream into symbols, their old meanings and six TOTO numbers.
   Fixed rules, no server and no AI: the same dream always gives the same numbers, and the text never leaves the page.
   Works in the browser (window.Dream) and in Node (require).

   Dream.read(text, {add: [ids], drop: [keys]}) -> {symbols, numbers, ticket, reasons, care}
   The 4D dream page passes zeros: true, because 0000 is a 4D number; dream4d.js makes its numbers.

   Where the numbers come from:
   H  Hua Hoey, the 36-number lottery played in the Straits Settlements, from the 1880s article "Hua-Hoey Lottery"
      (https://archive.org/details/biostor-283387). It lists the dreams that call for each number.
   L  Lao lottery animal numbers, 1-49 (https://www.sanook.com/campus/1395397/)
   S  Smorfia, the Neapolitan dream book, 1-49 (https://www.napolike.it/il-significato-dei-numeri-della-smorfia-napoletana-dall1-al-50)
   O  our own link, used where those lists don't cover a common dream; the note says why
   Meanings are lines from the classical Zhou Gong dream book (https://www.secretchina.com/news/b5/2009/08/17/306039.html);
   the English is our translation. */
(function (root, make) {
  if (typeof module === 'object' && module.exports) module.exports = make(); else root.Dream = make();
})(typeof self !== 'undefined' ? self : this, function () {
  // id | Chinese | English | element | numbers by source | English words | Chinese words | Zhou Gong line | translation | note
  const TABLE = `
snake|蛇|Snake|fire|H32,12,30 L32|snake,python,cobra,serpent|蛇|龍蛇入門主得財|A dragon or snake entering the door brings wealth.
dragon|龙|Dragon|earth|H5,15 L26|dragon,naga|龙,龍|龍蛇入門主得財|A dragon or snake entering the door brings wealth.
tiger|虎|Tiger|wood|H9,12,16 L6,46|tiger|虎|猛虎大吼主得官|A roaring tiger foretells high office.
lion|狮子|Lion|fire|H11 L5,45|lion,lioness|狮,獅|
fish|鱼|Fish|water|H21,8,26 L1,30,41|fish,fishing,goldfish,koi,arowana,shark,whale|鱼,魚|井內有魚遷官至|Fish in a well foretell promotion.
dog|狗|Dog|earth|H16,29 L11|dog,puppy,puppies|狗,犬|犬吠主人失財凶|A dog barking at its owner warns of lost money.
cat|猫|Cat|wood|H35 L14,18 S3|cat,kitten,kitty|猫,貓|貓捕鼠者主得財|A cat catching a rat brings wealth.
pig|猪|Pig|water|H10,29 L7,47 S4|pig,piglet,boar|猪,豬|殺豬吉豬自死凶|Killing a pig is lucky; a pig dying by itself is not.
ox|牛|Cow or buffalo|earth|H14,6 L9,49|cow,ox,oxen,buffalo,buffaloes,bull|牛|黃牛來家主富貴|A yellow ox coming home brings riches and rank.
horse|马|Horse|fire|H3,34,35 L12|horse,pony,ponies|马,馬|馬行千里大喜至|A horse travelling a thousand miles brings great joy.
rat|老鼠|Rat or mouse|water|H12 L15 S11|rat,mouse,mice|老鼠,鼠|白鼠引路人提攜|A white rat leading the way means someone will help you.
chicken|鸡|Chicken|metal|H36,7 L28|chicken,hen,rooster,cock,cockerel|鸡,雞|雞在樹上主得財|A chicken in a tree brings wealth.
bird|鸟|Bird|metal|H31,23,6 L21,22,25 S35|bird,crane,stork,swallow,pigeon,eagle,hawk,peacock,parrot,crow,owl|鸟,鳥,鹤,鶴,燕子,鸽子,鴿子,老鹰,老鷹,孔雀,乌鸦|鶴入懷中生貴子|A crane flying into your arms foretells a fine child.
goose|鹅鸭|Goose or duck|water|H7,6,26 L3,43|goose,geese,duck,duckling,swan|鹅,鵝,鸭,鴨|
turtle|龟|Turtle|water|H33,13,12 L27|turtle,tortoise|龟,龜|龜入井宅富貴至|A turtle entering the well or house brings riches and rank.
monkey|猴子|Monkey|metal|H2 L23|monkey,ape,gorilla|猴|
goat|羊|Goat or sheep|earth|H19 L35|goat,sheep,lamb|羊|食羊肉於堂上吉|Eating mutton in the hall is lucky.
deer|鹿|Deer|wood|H20 L34|deer,stag|鹿|
frog|青蛙|Frog|water|H27 L24|frog,toad|青蛙,蛤蟆,蟾蜍|
spider|蜘蛛|Spider|earth|H17 L33|spider,cobweb|蜘蛛|
butterfly|蝴蝶|Butterfly|wood|H22 L19|butterfly,butterflies,moth|蝴蝶|
bee|蜜蜂|Bee|fire|H25 L16|bee,wasp,hornet,beehive|蜜蜂,蜂|
elephant|大象|Elephant|earth|H26 L13|elephant|大象|
rabbit|兔子|Rabbit|wood|L8,48|rabbit,bunny,hare|兔|
seafood|虾蟹|Prawn or crab|water|H18 L31,39|prawn,shrimp,crab,lobster|虾,蝦,蟹|
fox|狐狸|Fox|fire|H34|fox|狐狸|
eel|鳗鱼|Eel|water|H30 L29|eel|鳗鱼,鰻魚,黄鳝|
insect|虫|Insect|earth|H7,27|insect,ant,cockroach,flea,louse,lice,mosquito,mosquitoes,bug,worm|虫,蟲,蚂蚁,螞蟻,蟑螂,蚊子|
fire|火|Fire|fire|H28,19,33|fire,flame,burning,burnt,burned,ablaze,explosion|火|火燒日月有人助|Fire reaching the sun and moon means someone will help you.
water|水|Water|water|H4,31,33|water,swim,swimming,swam,drowning,drowned,pool|水,游泳|水上行者主大吉|Walking on water is very lucky.
sea|海|Sea|water|H15,27|sea,ocean,beach,wave,tsunami|海|
river|河|River or bridge|water|H31,10|river,stream,bridge,waterfall,lake|河,江,桥,橋,瀑布,湖|修橋樑者萬事通|Building a bridge means all goes smoothly.
flood|洪水|Flood|water|H27,33|flood,flooded,flooding|洪水,水灾,水災,淹水|
rain|雨|Rain or storm|water|H23,25,31|rain,raining,rained,rainy,storm,typhoon|雨,台风,颱風|行路逢雨有酒食|Meeting rain on the road means food and wine are coming.
thunder|雷电|Thunder|wood|H35,25|thunder,lightning,thunderstorm|雷,闪电,閃電|雷霆作聲官位至|A clap of thunder foretells high office.
sun|太阳|Sun|fire|H9,36,3|sun,sunrise,sunset,sunshine|太阳,太陽,日出,日落|日月入懷子女貴|The sun or moon entering your arms foretells fine children.
moon|月亮|Moon|water|H11|moon,moonlight|月亮,月光|日月入懷子女貴|The sun or moon entering your arms foretells fine children.
sky|天空|Sky or stars|metal|H35,2|sky,star,skies,heaven|天空,星星|
light|灯|Light or candle|fire|H3,28,7|light,lamp,lantern,candle|灯,燈,蜡烛,蠟燭|
dark|黑暗|Darkness or cloud|water|H25,31|dark,darkness,cloud,smoke|黑暗,乌云,烏雲,烟,煙|火煙黑色主疾病|Black smoke warns of illness.
wind|风|Wind|wood|H11,10|wind,windy,breeze|风,風|
mountain|山|Mountain|earth|H36,9|mountain,hill,cliff,volcano|山|身入山中百事吉|Going into the mountains makes everything lucky.
tree|树|Tree or forest|wood|H5,25,36|tree,forest,jungle,wood,bamboo|树,樹,森林,竹|登大樹名利顯揚|Climbing a great tree brings fame and profit.
flower|花|Flower|wood|H6,5,12|flower,blossom,rose,orchid|花|枯木開花子孫興|Dead wood flowering means the family will prosper.
fruit|水果|Fruit|wood|H18,17,29|fruit,apple,orange,durian,mango,mangoes,banana,pear|水果,果,苹果,榴莲,榴槤|果林中行主得財|Walking in an orchard brings wealth.
boat|船|Boat|water|H10,15,12|boat,ship,ferry,ferries,cruise,sampan|船|乘船渡江河得官|Crossing a river by boat foretells high office.
house|房子|House|earth|H26,28|house,home,flat,apartment,building,hdb,condo|房子,屋,家里,家裡,房间|家起高樓安穩事|Building a tall house means things will be stable.
door|门|Door|wood|H21|door,gate|门,門|門戶大開大吉利|A wide open door is very lucky.
climbing|上高|Climbing or stairs|earth|H11,5|climb,climbing,climbed,stairs,staircase,ladder,tower,lift,escalator|楼梯,樓梯,爬,电梯,電梯|登大樹名利顯揚|Climbing a great tree brings fame and profit.
well|井|Well|water|H33|a well,the well,old well,wishing well|水井,井|井中照身祿位至|Seeing yourself in a well foretells rank and salary.
kitchen|厨房|Kitchen or cooking|fire|H28,26|kitchen,cooking,stove,oven|厨房,廚房,煮,灶|
temple|庙|Temple|fire|H25,6|temple,church,mosque,shrine,altar|庙,廟,寺,教堂|入神廟神動大吉|A god moving as you enter its temple is very lucky.
god|神佛|God or Buddha|fire|H6,34 S8,13|god,goddess,buddha,guanyin,guan yin,kuan yin,deity,deities,angel,jesus,virgin mary,tua pek kong,da bo gong,ganesha,joss stick,incense,praying,prayed|神,佛,观音,觀音,菩萨,菩薩,大伯公,妈祖,烧香,拜拜|諸佛菩薩大吉利|Buddhas and bodhisattvas are very lucky.
monk|僧尼|Monk or nun|metal|H30,31,34 S37|monk,nun,priest|和尚,尼姑,僧|僧師教授唸經吉|A monk teaching you to chant is lucky.
ghost|鬼|Ghost|water|H2 S48|ghost,spirit,demon,devil,zombie,monster,pontianak,haunted|鬼,僵尸|活鬼在園百憂去|A living ghost in the garden means your worries go away.
dead|死人|Dead person|water|H14,33,31 S47|dead,death,died,dying,corpse,dead body,dead bodies|死|死人復活主有信|The dead coming back to life means news is coming.
departed|先人|Departed loved one|earth|H31 S48,47|late father,late mother,late dad,late mum,late grandfather,late grandmother,late grandma,late grandpa,late husband,late wife,passed away,ancestor|先人,祖先,去世,过世,過世,往生|見先亡尊親大吉|Seeing a departed elder is very lucky.
coffin|棺材|Coffin or funeral|wood|H4,28,32|coffin,casket,funeral,wake,hearse|棺,葬礼,葬禮,丧事,喪事|抬棺入宅祿位至|A coffin carried into the house foretells rank and salary.
grave|坟墓|Grave|earth|H26,30|grave,graveyard,cemetery,cemeteries,tomb|坟,墳,墓|塚墓上開花大吉|Flowers blooming on a grave are very lucky.
blood|血|Blood|fire|H29,33,28 S18|blood,bleeding,bloody,bled|血|殺人血污衣得財|Clothes stained with blood mean wealth.
knife|刀|Knife or weapon|metal|H29 S41|knife,knives,sword,gun,weapon,stabbed|刀,剑,劍,枪,槍|失落刀劍主破財|Losing a sword warns of lost money.
killing|杀|Killing|metal|H29,33|kill,killed,killing,murder,murdered,murderer|杀,殺,凶手|
fight|打架|Fighting|metal|H9,28 S38|fight,fighting,fought,war,punch,punched,beaten,quarrel,argument|打架,打仗,战争,戰爭,吵架|
thief|贼|Thief or robbery|metal|H9,17|thief,thieves,robber,robbery,robbed,burglar,stole,stolen,steal,stealing|贼,賊,小偷,抢劫,搶劫,偷|
official|官|Police or official|metal|H28,23,19 S24,12|police,policeman,policewoman,policemen,officer,judge,court,soldier,army,minister,guard|警察,官,法官,士兵,军人,軍人,部长|面對官者主大吉|Coming face to face with an official is very lucky.
prison|监狱|Prison|metal|S44|prison,jail,handcuffs,arrested|监狱,監獄,坐牢,被捕|坐獄中必有恩赦|Sitting in prison means a pardon will come.
money|钱|Money|metal|H32,13,12,26 S46|money,cash,coin,dollar,rich,wallet,bank,treasure,ang bao,angbao,red packet|钱,錢,红包,紅包,财,財|拾得錢物皆大吉|Picking up money or goods is always very lucky.
gold|金银|Gold or jewels|metal|H32,3|gold,golden,silver,jewel,jewellery,jewelry,diamond,pearl,ring,necklace,jade|金,银,銀,珠宝,珠寶,钻石,鑽石,玉|金銀珠寶主富貴|Gold, silver and jewels mean riches and rank.
wedding|婚礼|Wedding|fire|H6,10,23,33|wedding,married,marry,marrying,marriage,bride,groom|婚,新娘,新郎|
baby|婴儿|Baby or pregnancy|wood|H16,22,5 S9|baby,babies,pregnant,pregnancy,giving birth,gave birth,newborn|婴儿,嬰兒,宝宝,寶寶,怀孕,懷孕,生孩子|日月昏暗孕婦吉|A darkened sun and moon are lucky for a pregnant woman.
child|孩子|Child|wood|H5 S15,2,9|child,children,kid,boy,girl,son,daughter|孩子,小孩,儿子,兒子,女儿,女兒,男孩,女孩|
parents|父母|Parents|earth|H31|mother,father,mum,mom,mummy,dad,daddy,parent,grandmother,grandfather,grandma,grandpa,ah ma,ah gong|父母,爸爸,妈妈,媽媽,父亲,父親,母亲,母親,爷爷,爺爺,奶奶,外公,外婆|
sibling|兄弟姐妹|Brother or sister|wood|H12,24|brother,sister,sibling|哥哥,弟弟,姐姐,妹妹,兄弟|
elder|老人|Old person|earth|H20,34|old man,old woman,old lady,old uncle,old auntie|老人,老伯,老婆婆,老公公|
woman|女人|Woman|water|H21,22,16|woman,women,lady,ladies|女人,女子|
naked|裸体|Naked|metal|H35 S21|naked,nude,no clothes,without clothes|裸,没穿衣服,沒穿衣服|露體無衣主大利|Being without clothes brings great profit.
crying|哭|Crying|water|H16|cry,crying,cried,tears,weeping|哭|放聲大哭歡樂至|Crying out loud means joy is coming.
laughing|笑|Laughing|fire|S19|laugh,laughing,laughed,laughter|笑|
music|歌舞|Singing or a show|fire|H18,5,29|sing,singing,sang,song,dance,dancing,danced,music,concert,theatre,opera,movie,actor,actress,drum|唱歌,跳舞,音乐,音樂,演戏,演戲,鼓|
party|宴会|Party or festival|fire|S20,25|party,parties,celebration,birthday,christmas,festival|宴会,宴會,派对,派對,生日,圣诞,聖誕|
king|皇帝|King or leader|earth|H1|king,queen,emperor,empress,president,prime minister,prince,princess|皇帝,国王,國王,皇后,总统,總統,总理,總理|新授官爵主貴子|Being given a title foretells a fine child.
school|考试|School or exam|water|H36,11,7,17|school,exam,examination,classroom,teacher,homework|学校,學校,考试,考試,老师,老師,上课|
teeth|牙齿|Teeth|metal|O31,34|tooth,teeth|牙,齿,齒|齒落更生子孫興|Teeth falling out and growing back means the family will prosper.|The old dream book ties falling teeth to parents, so we use the Hua Hoey number for parents, then the Smorfia number for the head.
hair|头发|Hair|wood|H22|hair,bald,haircut|头发,頭髮,秃头|頭髮再生主長壽|Hair growing back means a long life.
falling|坠落|Falling|earth|O11,5|falling,fell,fall|坠落,墜落,跌,掉下|||The old lists have no number for falling, so we use the Hua Hoey numbers for heights and climbing.
flying|飞|Flying|metal|O35,23|flying,fly,flew,floating,wings|飞,飛|身生羽翼飛大吉|Growing wings and flying is very lucky.|The old lists have no number for flying, so we use the Hua Hoey numbers for the sky and the swallow.
chased|被追|Being chased|fire|O9,28|chased,chasing,chase,ran after me,running after me,running away,ran away,escape,escaping,escaped|追,逃|||The old lists have no number for being chased, so we use the Hua Hoey numbers for robbery and fighting.
lost|迷路|Lost|wood|O36,31|lost,maze|迷路,迷失|||The old lists have no number for being lost, so we use the Hua Hoey numbers for wandering in a wood and a river with no crossing.
vehicle|车|Car, bus or train|metal|O33,34,12|car,bus,buses,taxi,lorry,lorries,truck,train,mrt,motorbike,motorcycle,bicycle,driving,drove,accident|车,車|車入門主有凶事|A vehicle coming through the door is a warning.|No cars in the 1880s, so we use the Hua Hoey numbers for being carried in a chair and a horse in motion.
plane|飞机|Aeroplane|metal|O35,15|plane,aeroplane,airplane,airport,helicopter|飞机,飛機,机场,機場|||No planes in the 1880s, so we use the Hua Hoey numbers for something in the sky and foreign travel.
rice|米饭|Rice or food|earth|H26,12,13,8|rice,food,eating,noodles,dinner,lunch,feast|饭,飯,米,食物,吃|
meat|肉|Meat|metal|H29,22 S49|meat,pork,beef,mutton,steak,butcher|肉|
wine|酒|Wine or drinking|water|H4,7,19 S45,14|wine,beer,whisky,whiskey,alcohol,drunk|酒,喝醉|人請飲酒主長命|Being invited to drink means a long life.
tea|茶|Tea or coffee|wood|H7 S42|tea,coffee,kopi|茶,咖啡|
milk|奶|Milk|metal|H24|milk|牛奶|
egg|蛋|Egg|earth|H20,26|egg|蛋|雞抱卵主有大喜|A hen sitting on eggs brings great joy.
toilet|粪|Toilet|earth|S27|toilet,poop,shit,faeces,feces,poo,urine,pee|粪,糞,厕所,廁所,大便,屎,尿|糞土堆者錢財眾|A heap of dung means plenty of money.
clothes|衣服|Clothes|wood|H26,18,17|clothes,dress,shirt,coat,gown,trousers|衣服,裙|穿錦繡衣子孫榮|Wearing brocade means the family will flourish.
hat|帽子|Hat|wood|H30,13|hat,cap,helmet|帽|
mirror|镜子|Mirror or glasses|metal|H21|mirror,glasses,spectacles|镜,鏡|照鏡明吉暗者凶|A clear mirror is lucky, a dim one is not.
illness|病|Illness or medicine|water|H30,16|sick,ill,illness,medicine,hospital,doctor,nurse,surgery|病,药,藥,医院,醫院,医生,醫生|病人哭笑疾病除|A patient crying or laughing means the illness will pass.
gift|礼物|Gift|earth|H10|gift,present|礼物,禮物|
boss|老板|Boss or landlord|earth|S31|boss,landlord,manager|老板,老闆,房东|
red|红色|Red|fire|H21,13|red|红,紅|
yellow|黄色|Yellow|earth|H9|yellow|黄,黃|
green|绿色|Green|wood|H17|green|绿,綠|`;
  // The numbers the 1880s article says to stake alongside each of its first 18.
  const PARTNERS = { 1: [18, 3], 2: [18, 8], 3: [1, 6, 23, 28], 4: [28, 20, 10], 5: [18, 25], 6: [3, 14, 32], 7: [32, 6], 8: [2, 11, 6],
    9: [31, 36, 16], 10: [12, 29, 23, 9], 11: [9, 8, 20], 12: [13, 16, 29], 13: [21, 14, 12], 14: [17, 31, 28], 15: [35], 16: [4, 12, 9],
    17: [14, 31, 3], 18: [1, 2, 17, 19] };
  const FROM = { fire: 'wood', earth: 'fire', metal: 'earth', water: 'metal', wood: 'water' };      // the element that produces each one
  const HETU = { water: [1, 6], fire: [2, 7], wood: [3, 8], metal: [4, 9], earth: [5, 0] };
  const SOURCES = { H: 'Hua Hoey', L: 'Lao lottery', S: 'Neapolitan Smorfia', O: 'our own link' };

  const list = s => s ? s.split(',') : [];
  const SYMBOLS = TABLE.trim().split('\n').map(line => {
    const [id, zh, en, element, nums, words, zhWords, line_, gloss, note] = line.split('|');
    const numbers = [];
    for (const part of nums.split(' ')) for (const n of list(part.slice(1))) {
      const old = numbers.find(x => x.n === +n);
      if (old) old.sources.push(part[0]); else numbers.push({ n: +n, sources: [part[0]] });
    }
    return { id, zh, en, element, numbers, words: list(words), zhWords: list(zhWords), line: line_ || '', gloss: gloss || '', note: note || '' };
  });
  const byId = Object.fromEntries(SYMBOLS.map(s => [s.id, s]));

  // Phrases that contain a symbol's word but mean something else.
  const IGNORE_EN = ['fall asleep', 'fell asleep', 'falling asleep', 'fell in love', 'falling in love', 'hot dog', 'no light', 'red light', 'at present', 'woke up', 'wake up', 'last night', 'light blue', 'light green'];
  const IGNORE_ZH = ['马上', '馬上', '马来', '馬來', '花钱', '花錢', '花了', '小心', '风水', '風水', '山水', '现金', '马路', '馬路', '神奇', '精神', '金色', '老虎机', '江山', '黄金', '黃金', '笑话', '玉米'];
  const esc = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const EN = [...IGNORE_EN.map(w => [w, null]), ...SYMBOLS.flatMap(s => s.words.map(w => [w, s.id]))].sort((a, b) => b[0].length - a[0].length);
  const ZH = [...IGNORE_ZH.map(w => [w, /金/.test(w) && w !== '现金' ? 'gold' : w === '现金' ? 'money' : null]), ...SYMBOLS.flatMap(s => s.zhWords.map(w => [w, s.id])),
    ['火车', 'vehicle'], ['火車', 'vehicle'], ['飞鱼', 'fish']].sort((a, b) => b[0].length - a[0].length);
  const EN_MAP = new Map(EN), ZH_MAP = new Map(ZH);
  const EN_RE = new RegExp('\\b(' + EN.map(([w]) => esc(w)).join('|') + ')(e?s)?\\b', 'g');
  const ZH_RE = new RegExp(ZH.map(([w]) => esc(w)).join('|'), 'g');
  const NOT_RE = /\b(no|without|wasn't an?|not an?|isn't an?|never saw an?)\s+$/;
  const NOT_ZH = /(没有|沒有|不是)$/;

  function findSymbols(text) {
    const found = new Map(), t = text.toLowerCase().replace(/[’‘]/g, "'");
    const see = (id, at) => { if (id && (!found.has(id) || found.get(id) > at)) found.set(id, at); };
    for (const m of t.matchAll(EN_RE)) if (!NOT_RE.test(t.slice(0, m.index))) see(EN_MAP.get(m[1]), m.index);
    for (const m of t.matchAll(ZH_RE)) if (!NOT_ZH.test(t.slice(0, m.index))) see(ZH_MAP.get(m[0]), m.index);
    return [...found].sort((a, b) => a[1] - b[1]).map(([id]) => byId[id]);
  }

  /* Numbers seen in the dream. Long ones are cut into pairs from the left; a pair above 49 becomes its two digits.
     1592 -> 15, 9, 2. */
  function toBalls(digits) {
    const out = [];
    for (let i = 0; i < digits.length; i += 2) {
      const p = digits.slice(i, i + 2);
      if (+p >= 1 && +p <= 49) out.push(+p); else for (const c of p) if (+c) out.push(+c);
    }
    return out;
  }
  const UNITS = { two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, eleven: 11, twelve: 12, thirteen: 13, fourteen: 14,
    fifteen: 15, sixteen: 16, seventeen: 17, eighteen: 18, nineteen: 19 };
  const TENS = { twenty: 20, thirty: 30, forty: 40, fifty: 50, sixty: 60, seventy: 70, eighty: 80, ninety: 90 };
  const ZH_DIGIT = { 一: 1, 二: 2, 两: 2, 兩: 2, 三: 3, 四: 4, 五: 5, 六: 6, 七: 7, 八: 8, 九: 9 };
  const AGO = '(?!\\s*(?:more\\s+)?(?:times|days?|nights?|weeks?|months?|hours?|minutes?)\\b)';
  const NUM_RE = new RegExp('\\d[\\d,]*' + '(?![\\d]*\\s*d\\b)' + AGO + '(?!\\d)|\\b(' + Object.keys(TENS).join('|') + ')(?:[\\s-](one|' + Object.keys(UNITS).slice(0, 8).join('|') + '))?\\b' + AGO
    + '|\\b(' + Object.keys(UNITS).join('|') + ')\\b' + AGO + '|([一二两兩三四五六七八九十]+)(?=[条條只隻个個头頭匹位人号號块塊张張朵棵艘辆輛间間颗顆])', 'g');
  function findNumbers(text, zeros) {
    const out = [];
    for (const m of text.toLowerCase().matchAll(NUM_RE)) {
      let d;
      if (m[1]) d = TENS[m[1]] + (m[2] === 'one' ? 1 : UNITS[m[2]] || 0);
      else if (m[3]) d = UNITS[m[3]];
      else if (m[4]) {
        const [a, b] = m[4].split('十');
        d = b === undefined ? ZH_DIGIT[a] : (a ? ZH_DIGIT[a] : 1) * 10 + (ZH_DIGIT[b] || 0);
        if (m[4] === '一') continue;                      // 一条, 一个: "a", not the number one
      } else d = m[0].replace(/,/g, '');
      const seen = String(d).slice(0, 12);
      if ((zeros || toBalls(seen).length) && !out.some(x => x.seen === seen)) out.push({ seen, balls: toBalls(seen) });
    }
    return out;
  }

  const CARE_RE = /\b(suicid\w*|kill(ed|ing)? my ?self|end(ed|ing)? my life|hang(ed|ing)? my ?self|want(ed)? to die|hurt(ing)? my ?self)\b|自杀|自殺|轻生|輕生|不想活|想死/i;

  /* Six numbers, taken in this order until there are six:
     1 numbers seen in the dream, 2 one number from each symbol in the order dreamt, then a second from each, and so on,
     3 the Hua Hoey partners of the numbers already picked, 4 He Tu numbers of the first symbol's element.
     With a member's 八字, steps 2 and 3 first take the numbers that belong to the element it favours for the draw, by their
     last digit, and step 4 uses that element. Numbers seen in the dream still come first. */
  function pick(symbols, numbers, favour) {
    const reasons = [], has = n => reasons.some(r => r.n === n);
    const take = (n, why) => { if (reasons.length < 12 && !has(n)) reasons.push({ n, ...why }); };
    for (const x of numbers) for (const b of x.balls) take(b, { kind: 'seen', seen: x.seen });
    const fits = n => HETU[favour].includes(n % 10), rounds = favour ? [fits, () => true] : [() => true];
    for (const ok of rounds) for (let k = 0; k < 9; k++) for (const s of symbols) if (s.numbers[k] && ok(s.numbers[k].n)) take(s.numbers[k].n, { kind: 'symbol', symbol: s.id, sources: s.numbers[k].sources });
    for (const ok of rounds) for (let i = 0; i < reasons.length && reasons.length < 12; i++) for (const p of PARTNERS[reasons[i].n] || []) if (ok(p)) take(p, { kind: 'partner', of: reasons[i].n });
    if (reasons.length) {
      let element = favour || (symbols.length ? symbols[0].element : Object.keys(HETU).find(e => HETU[e].includes(reasons[0].n % 10)));
      const n = reasons[0].n;                                 // when one element's numbers run out, go on with the element that produces it
      for (let e = 0; e < 5 && reasons.length < 12; e++, element = FROM[element]) for (let i = 1; i < 49; i++) { const c = (n + i - 1) % 49 + 1; if (HETU[element].includes(c % 10)) take(c, { kind: 'element', element }); }
    }
    if (favour) for (const r of reasons) r.fits = fits(r.n);
    return reasons;
  }

  function read(text, { add = [], drop = [], favour = '', zeros = false } = {}) {
    text = String(text || '').slice(0, 5000);
    if (CARE_RE.test(text)) return { care: true, symbols: [], numbers: [], ticket: [], reasons: [], all: [] };
    const symbols = findSymbols(text).filter(s => !drop.includes(s.id));
    for (const id of add) if (byId[id] && !symbols.includes(byId[id])) symbols.push(byId[id]);
    const numbers = findNumbers(text, zeros).filter(x => !drop.includes('#' + x.seen));
    const all = pick(symbols, numbers, HETU[favour] ? favour : ''), reasons = all.slice(0, 6);            // all: 12 numbers, best first, for the bigger bets
    return { care: false, symbols, numbers, all, reasons, ticket: reasons.map(r => r.n).sort((a, b) => a - b) };
  }

  return { read, SYMBOLS, SOURCES, HETU };
});
