/* HALO — editorial reference data (genres, aliases, seeds). Pure data, no logic. */
'use strict';
const GENRES = {
  'indie-rock': {name:'Indie Rock',ko:'인디 록',group:'rock',period:'1980s →',tagline:'독립적인 장면에서 시작된 다양한 기타 음악.',history:'1980년대 영국과 미국의 독립 레이블·공연 문화를 중심으로 발전했다. 하나의 정해진 소리라기보다, 기존 음악 산업 바깥에서 만들어진 여러 록 음악을 폭넓게 가리킨다.',hear:['기타와 목소리의 거칠거나 개인적인 질감','작은 공연장을 떠올리게 하는 에너지','밴드마다 서로 다른 편곡과 사운드'],rel:['dream-pop','post-punk','shoegaze'],visual:'stage'},
  'dream-pop': {name:'Dream Pop',ko:'드림팝',group:'rock',period:'1980s →',tagline:'멜로디가 안개처럼 번지는 음악.',history:'1980년대의 얼터너티브 팝·록 장면에서 발전한 음악적 경향. 콕토 트윈스(Cocteau Twins) 같은 아티스트가 보여준 공간감 있는 기타와 몽환적인 보컬은 이후 수많은 음악에 영향을 주었다.',hear:['잔향이 길게 남는 기타와 신시사이저','목소리가 하나의 악기처럼 섞이는 방식','부드럽게 이어지는 멜로디와 분위기'],rel:['shoegaze','ambient','indie-rock'],visual:'sky'},
  'shoegaze': {name:'Shoegaze',ko:'슈게이즈',group:'rock',period:'LATE 1980s →',tagline:'겹겹이 쌓인 기타 소리의 풍경.',history:'1980년대 후반 영국에서 등장해 1990년대 초 두드러진 록의 흐름. 다양한 기타 이펙트와 반복되는 소리, 노이즈와 멜로디가 결합된 두꺼운 음향이 특징이다.',hear:['층층이 겹치는 기타와 이펙트','가까이보다 멀리서 들리는 듯한 보컬','소리의 밀도와 갑작스러운 음량의 변화'],rel:['dream-pop','indie-rock','post-rock'],visual:'noise'},
  'ambient': {name:'Ambient',ko:'앰비언트',group:'electronic',period:'1970s →',tagline:'멜로디보다 공간과 공기에 귀 기울이는 음악.',history:'1970년대 브라이언 이노 등의 작업을 통해 널리 알려졌다. 주변 공간의 일부처럼 들리거나, 집중해 들을수록 작은 변화가 드러나는 음악적 접근이다.',hear:['길게 지속되며 서서히 변하는 소리','리듬보다 공간감과 음색의 변화','소리 사이의 침묵과 여백'],rel:['dream-pop','techno','post-rock'],visual:'air'},
  'house': {name:'House',ko:'하우스',group:'electronic',period:'1980s →',tagline:'사람들을 같은 박자에 묶는 댄스 음악.',history:'1980년대 미국 시카고의 클럽 문화와 흑인·라틴계·성소수자 커뮤니티를 중심으로 형성되었다. 디스코의 영향 아래 반복적인 비트와 베이스, 샘플을 발전시켰다.',hear:['일정하게 이어지는 4박자 킥 드럼','춤을 유도하는 반복적인 베이스','보컬·샘플이 반복되며 만드는 변화'],rel:['techno','disco','drum-bass'],visual:'club'},
  'techno': {name:'Techno',ko:'테크노',group:'electronic',period:'1980s →',tagline:'기계적인 리듬 속에서 발견하는 미세한 변화.',history:'1980년대 미국 디트로이트에서 흑인 음악가들을 중심으로 형성되었다. 신시사이저, 드럼 머신, 미래적인 감각을 결합한 전자음악의 중요한 흐름이다.',hear:['기계적으로 반복되는 리듬의 변화','신시사이저로 만든 질감과 공간','드럼 요소가 들어오고 빠지는 순간'],rel:['house','ambient','drum-bass'],visual:'machine'},
  'trip-hop': {name:'Trip-Hop',ko:'트립합',group:'electronic',period:'1990s →',tagline:'느린 비트와 영화 같은 어두운 공기.',history:'1990년대 영국 브리스틀 장면과 함께 알려진 음악적 흐름. 힙합의 비트와 샘플링을 기반으로 더빙, 소울, 전자음악 등 다양한 질감을 섞었다.',hear:['느리고 묵직한 드럼 루프','공간감을 만드는 샘플과 베이스','낮고 긴장감 있는 분위기'],rel:['hip-hop','ambient','neo-soul'],visual:'street'},
  'jazz': {name:'Jazz',ko:'재즈',group:'roots',period:'EARLY 1900s →',tagline:'즉흥과 대화로 변화하는 음악.',history:'20세기 초 미국의 흑인 음악 전통을 토대로 발전했다. 뉴올리언스 등 다양한 지역의 장면에서 출발해 스윙, 비밥, 모달 재즈 등 여러 갈래로 확장되었다.',hear:['연주자들이 주고받는 즉흥적인 선율','리듬의 미세한 밀고 당김','같은 곡 안에서도 달라지는 표현'],rel:['neo-soul','bossa-nova','hip-hop'],visual:'jazz'},
  'hip-hop': {name:'Hip-Hop',ko:'힙합',group:'roots',period:'1970s →',tagline:'리듬과 말, 도시의 문화가 만나는 자리.',history:'1970년대 뉴욕 브롱크스에서 흑인·라틴계 청년들의 문화적 실천과 함께 발전했다. DJ 문화, 랩, 샘플링 등과 연결되며 세계적으로 다양하게 확장되었다.',hear:['샘플링된 소리와 비트의 관계','랩의 플로우와 언어적 리듬','베이스와 드럼이 만드는 반복'],rel:['trip-hop','neo-soul','jazz'],visual:'street'},
  'neo-soul': {name:'Neo Soul',ko:'네오 소울',group:'roots',period:'1990s →',tagline:'소울의 감각을 현대적인 리듬으로 다시 듣기.',history:'1990년대 미국에서 널리 쓰이기 시작한 이름으로, 전통적인 소울·R&B에 힙합, 재즈, 펑크 등의 요소를 결합한 음악을 가리킨다.',hear:['리듬을 살짝 뒤로 놓는 느긋한 그루브','유연한 보컬 프레이징','따뜻한 악기 톤과 복잡한 화성'],rel:['hip-hop','jazz','trip-hop'],visual:'room'},
  'bossa-nova': {name:'Bossa Nova',ko:'보사노바',group:'roots',period:'LATE 1950s →',tagline:'조용한 기타와 유연한 리듬의 대화.',history:'1950년대 말 브라질 리우데자네이루에서 발전했다. 삼바의 리듬에 재즈의 화성적 감각 등이 더해져 절제된 보컬과 기타 연주로 알려졌다.',hear:['부드럽게 교차하는 기타의 리듬','힘을 빼고 속삭이듯 부르는 노래','작고 섬세한 박자의 움직임'],rel:['jazz','neo-soul','ambient'],visual:'window'},
  'drum-bass': {name:'Drum & Bass',ko:'드럼 앤 베이스',group:'electronic',period:'1990s →',tagline:'빠른 브레이크비트와 깊은 저음.',history:'1990년대 초 영국의 정글·레이브 문화에서 발전했다. 복잡하게 잘린 빠른 드럼 리듬과 깊은 서브베이스가 음악의 중심을 이룬다.',hear:['빠르게 잘리고 재배열되는 드럼','낮고 길게 울리는 베이스','격렬한 리듬과 부드러운 분위기의 대비'],rel:['house','techno','trip-hop'],visual:'machine'},
  'post-punk': {name:'Post-Punk',ko:'포스트펑크',group:'rock',period:'LATE 1970s →',tagline:'펑크 이후 새롭게 실험한 리듬과 소리.',history:'1970년대 후반 펑크 록 이후 영국을 비롯한 여러 장면에서 발전했다. 펑크의 에너지를 바탕으로 전자음악, 더브, 아트 록 등 다양한 실험을 시도했다.',hear:['선명하게 앞으로 나오는 베이스 라인','반복되는 기타 패턴과 건조한 드럼','불안하거나 긴장감 있는 표현'],rel:['indie-rock','shoegaze','house'],visual:'stage'},
  'post-rock': {name:'Post-Rock',ko:'포스트록',group:'rock',period:'1990s →',tagline:'록 악기로 만드는 넓고 긴 풍경.',history:'1990년대에 널리 쓰이기 시작한 범주로, 전통적인 노래 구조보다 악기의 음색, 반복, 길게 쌓아 올리는 구성을 탐구하는 록 음악을 가리킨다.',hear:['천천히 변화하는 반복적인 기타 패턴','작은 소리에서 커지는 긴 호흡','노래보다 악기 자체가 만드는 서사'],rel:['shoegaze','ambient','indie-rock'],visual:'sky'},
  'city-pop': {name:'City Pop',ko:'시티팝',group:'roots',period:'1970s–80s →',tagline:'도시적인 감각이 남아 있는 일본 팝.',history:'1970~80년대 일본에서 발전한 도시적 대중음악의 느슨한 범주. AOR, 펑크, 디스코, 소울 등 다양한 영향을 받아 세련된 편곡과 스튜디오 사운드가 특징으로 꼽힌다.',hear:['매끄러운 베이스와 드럼의 그루브','브라스·키보드가 만드는 화려한 편곡','팝 멜로디와 댄스 리듬의 결합'],rel:['neo-soul','house','jazz'],visual:'city'},
  'disco': {name:'Disco',ko:'디스코',group:'electronic',period:'1970s →',tagline:'댄스플로어 위에서 생겨난 반짝이는 리듬.',history:'1970년대 미국의 클럽 장면에서 발전했다. 흑인·라틴계·성소수자 커뮤니티의 음악 문화와 깊게 연결되며 이후 하우스 등 댄스 음악에 큰 영향을 주었다.',hear:['반복적인 4박자 킥과 하이햇','현악기와 베이스의 춤추는 편곡','곡 전체를 밀어가는 긴 그루브'],rel:['house','city-pop','neo-soul'],visual:'club'}
};
GENRES['k-pop'] = {name:'K-Pop',ko:'케이팝',group:'pop',period:'1990s →',tagline:'다양한 사운드가 교차하는 한국 대중음악의 흐름.',history:'한국의 대중음악 산업과 아티스트 문화 속에서 발전한 폭넓은 범주다. 곡에 따라 R&B, 힙합, 록, 전자음악, 발라드 등 다양한 음악적 요소가 섞인다. K-Pop이라는 큰 분류만으로 개별 곡의 사운드를 단정할 수 없다.',hear:['드럼과 베이스가 어떤 장르의 리듬을 따르는지','보컬과 신시사이저·기타의 배열','곡 안에서 바뀌는 분위기와 편곡'],rel:['hip-hop','neo-soul','house'],visual:'stage'};
GENRES['rnb'] = {name:'R&B',ko:'알앤비',group:'roots',period:'1940s →',tagline:'리듬과 블루스의 다양한 갈래가 이어지는 음악.',history:'미국 흑인 대중음악의 역사에서 발전한 넓은 범주로, 시대에 따라 소울, 펑크, 힙합, 팝 등과 교차했다. 오늘날의 R&B도 하나의 고정된 질감보다는 여러 하위 흐름을 포함한다.',hear:['드럼과 베이스가 만드는 그루브','보컬의 리듬과 프레이징','화음과 악기 구성에서 드러나는 영향'],rel:['neo-soul','hip-hop','jazz'],visual:'room'};
GENRES['electronic'] = {name:'Electronic',ko:'전자음악',group:'electronic',period:'20TH CENTURY →',tagline:'전자적인 소리로 확장되는 수많은 음악의 세계.',history:'전자악기, 합성음, 샘플링 및 컴퓨터 제작을 중심으로 전개된 폭넓은 음악 범주. 앰비언트, 테크노, 하우스, IDM, 드럼 앤 베이스 등 서로 다른 흐름이 공존하며 한 가지 리듬으로 정의되지 않는다.',hear:['신시사이저와 샘플링으로 만든 음색','반복되는 리듬과 변형되는 패턴','질감·공간감·저음의 변화를 들어보기'],rel:['ambient','techno','house','drum-bass'],visual:'machine'};
GENRES['ballad'] = {name:'Ballad',ko:'발라드',group:'pop',period:'20TH CENTURY →',tagline:'이야기와 목소리에 집중하는 느린 노래의 여러 흐름.',history:'발라드는 전통적인 서사 노래부터 현대의 팝 발라드까지 이어지는 폭넓은 범주다. 한국의 발라드 역시 포크, 팝, 록, R&B 등 여러 음악과 섞여 발전했다. 느리다는 이유만으로 모두 같은 장르라고 단정할 수는 없다.',hear:['가사와 보컬 표현이 만드는 감정','악기 편곡이 점차 변하는 방식','팝·R&B·록과 교차하는 소리'],rel:['rnb','k-pop','city-pop'],visual:'room'};
GENRES['idol-pop'] = {name:'Idol Pop',ko:'아이돌 팝',group:'pop',period:'1990s →',tagline:'음악·퍼포먼스·팬 문화가 결합된 대중음악의 한 갈래.',history:'아이돌 팝은 엄밀히 하나의 음향적 장르보다는 그룹 중심의 대중음악 제작·공연 문화에 가까운 범주다. R&B, 힙합, 댄스팝, 하우스 등 다양한 리듬과 사운드가 곡마다 결합된다.',hear:['곡마다 다른 드럼과 베이스 스타일','보컬·랩·퍼포먼스와 연결되는 편곡','장르가 바뀌는 순간'],rel:['k-pop','rnb','house'],visual:'stage'};
/* [id, title, artist, genreId] — offline starter catalogue (ids are stored in user data; never rename). */
const STARTER_TRACKS = [
 ['space-song','Space Song','Beach House','dream-pop'],['heaven-las-vegas','Heaven or Las Vegas','Cocteau Twins','dream-pop'],['fade-into-you','Fade Into You','Mazzy Star','dream-pop'],['sugar-pill','Sugar for the Pill','Slowdive','dream-pop'],
 ['only-shallow','Only Shallow','My Bloody Valentine','shoegaze'],['when-sun-hits','When the Sun Hits','Slowdive','shoegaze'],['vapour-trail','Vapour Trail','Ride','shoegaze'],['sweetness-light','Sweetness and Light','Lush','shoegaze'],
 ['someday','Someday','The Strokes','indie-rock'],['505','505','Arctic Monkeys','indie-rock'],['archie','Archie, Marry Me','Alvvays','indie-rock'],['there-is-a-light','There Is a Light That Never Goes Out','The Smiths','indie-rock'],
 ['disorder','Disorder','Joy Division','post-punk'],['age-consent','Age of Consent','New Order','post-punk'],['forest','A Forest','The Cure','post-punk'],['love-will-tear','Love Will Tear Us Apart','Joy Division','post-punk'],
 ['ending-ascent','An Ending (Ascent)','Brian Eno','ambient'],['aphex-3','#3','Aphex Twin','ambient'],['green','Green','Hiroshi Yoshimura','ambient'],['says','Says','Nils Frahm','ambient'],
 ['your-love','Your Love','Frankie Knuckles','house'],['one-more-time','One More Time','Daft Punk','house'],['nanana','(It Goes Like) Nanana','Peggy Gou','house'],['bar-a-thym','Bar A Thym','Kerri Chandler','house'],
 ['the-bells','The Bells','Jeff Mills','techno'],['jupiter-jazz','Jupiter Jazz','Underground Resistance','techno'],['no-ufos','No UFO’s','Model 500','techno'],['sgadi','Sgadi Li Mi','Charlotte de Witte','techno'],
 ['teardrop','Teardrop','Massive Attack','trip-hop'],['glory-box','Glory Box','Portishead','trip-hop'],['hell-is-round','Hell Is Round the Corner','Tricky','trip-hop'],['midnight-perfect','Midnight in a Perfect World','DJ Shadow','trip-hop'],
 ['so-what','So What','Miles Davis','jazz'],['naima','Naima','John Coltrane','jazz'],['my-funny-valentine','My Funny Valentine','Chet Baker','jazz'],['cantaloupe','Cantaloupe Island','Herbie Hancock','jazz'],
 ['electric-relaxation','Electric Relaxation','A Tribe Called Quest','hip-hop'],['doomsday','Doomsday','MF DOOM','hip-hop'],['ny-state','N.Y. State of Mind','Nas','hip-hop'],['feather','Feather','Nujabes','hip-hop'],
 ['on-on','On & On','Erykah Badu','neo-soul'],['untitled','Untitled (How Does It Feel)','D’Angelo','neo-soul'],['good-days','Good Days','SZA','neo-soul'],['pink-white','Pink + White','Frank Ocean','neo-soul'],
 ['chega','Chega de Saudade','João Gilberto','bossa-nova'],['ipanema','The Girl from Ipanema','Stan Getz & João Gilberto','bossa-nova'],['wave','Wave','Antônio Carlos Jobim','bossa-nova'],['agua','Água de Beber','Astrud Gilberto','bossa-nova'],
 ['inner-city','Inner City Life','Goldie','drum-bass'],['brown-bag','Brown Paper Bag','Roni Size / Reprazent','drum-bass'],['horizons','Horizons','LTJ Bukem','drum-bass'],['original-nuttah','Original Nuttah','Shy FX','drum-bass'],
 ['sparkle','Sparkle','Tatsuro Yamashita','city-pop'],['plastic-love','Plastic Love','Mariya Takeuchi','city-pop'],['stay-with-me','Stay With Me','Miki Matsubara','city-pop'],['remember-summer','Remember Summer Days','Anri','city-pop'],
 ['first-breath','First Breath After Coma','Explosions in the Sky','post-rock'],['your-hand','Your Hand in Mine','Explosions in the Sky','post-rock'],['hoppipolla','Hoppípolla','Sigur Rós','post-rock'],['mogwai-fear','Mogwai Fear Satan','Mogwai','post-rock'],
 ['i-feel-love','I Feel Love','Donna Summer','disco'],['le-freak','Le Freak','Chic','disco'],['good-times','Good Times','Chic','disco'],['stayin-alive','Stayin’ Alive','Bee Gees','disco']
];
const SEARCH_ALIASES = {
  '아돌라':'ADÉLA','아델라':'ADÉLA','adela':'ADÉLA','니콜키드먼':'Nicole Kidman','니콜 키드먼':'Nicole Kidman',
 '크러쉬':'Crush','크러시':'Crush','crush 크러쉬':'Crush',
 '키라라':'KIRARA',
 '위켄드':'The Weeknd','더 위켄드':'The Weeknd','위켄드 the weeknd':'The Weeknd',
 '아리아나 그란데':'Ariana Grande','아리아나':'Ariana Grande','빌리 아일리시':'Billie Eilish',
 '테일러 스위프트':'Taylor Swift','브루노 마스':'Bruno Mars','사브리나 카펜터':'Sabrina Carpenter',
 '찰리 엑스씨엑스':'Charli xcx','찰리 엑스시엑스':'Charli xcx','타일러 더 크리에이터':'Tyler, The Creator',
 '켄드릭 라마':'Kendrick Lamar','시저':'SZA','프랭크 오션':'Frank Ocean',
 '라디오헤드':'Radiohead','콜드플레이':'Coldplay','오아시스':'Oasis',
 '엔시티 위시':'NCT WISH','엔시티위시':'NCT WISH','엔시티위쉬':'NCT WISH','nct위시':'NCT WISH',
 '엔시티':'NCT','롱샷':'LNGSHOT','롱 샷':'LNGSHOT','longshot':'LNGSHOT','lngshot':'LNGSHOT',
 '비프리':'B-Free','비 프리':'B-Free','bfree':'B-Free','비프리 bfree':'B-Free','아이유':'IU','이지은':'IU','뉴진스':'NewJeans','방탄소년단':'BTS','에스파':'aespa',
 '블랙핑크':'BLACKPINK','르세라핌':'LE SSERAFIM','르세라핌':'LE SSERAFIM',
 '아이브':'IVE','에이티즈':'ATEEZ','세븐틴':'SEVENTEEN','투모로우바이투게더':'TOMORROW X TOGETHER',
 '악뮤':'AKMU','잔나비':'JANNABI','혁오':'HYUKOH','태연':'TAEYEON','백예린':'Yerin Baek',
 '샤이니':'SHINee','엑소':'EXO','지드래곤':'G-DRAGON','빅뱅':'BIGBANG',
 '펜타포트':'Pentaport','에이펙스트윈':'Aphex Twin','에이펙스 트윈':'Aphex Twin',
 '다프트펑크':'Daft Punk','포텟':'Four Tet','포 테트':'Four Tet',
 '보즈오브캐나다':'Boards of Canada','보즈 오브 캐나다':'Boards of Canada',
 '전자음악':'Electronic','일렉트로닉':'Electronic','테크노':'Techno','하우스':'House',
 '드럼앤베이스':'Drum and Bass','앰비언트':'Ambient','슈게이즈':'Shoegaze'
};
const OFFLINE_STARTERS = [
 ['iu-night-letter','밤편지','IU','K-Pop'],['iu-jamjam','잼잼','IU','Electronic'],
 ['iu-good-day','좋은 날','IU','K-Pop'],['iu-palette','팔레트','IU','K-Pop'],
 ['iu-love-wins','Love wins all','IU','Ballad'],['iu-strawberry','strawberry moon','IU','K-Pop'],
 ['nj-attention','Attention','NewJeans','R&B'],['nj-ditto','Ditto','NewJeans','K-Pop'],
 ['nj-super-shy','Super Shy','NewJeans','Electronic'],['nj-omg','OMG','NewJeans','K-Pop'],
 ['nj-hype-boy','Hype Boy','NewJeans','R&B'],['nj-eta','ETA','NewJeans','Electronic'],
 ['aphex-windowlicker','Windowlicker','Aphex Twin','Electronic'],
 ['aphex-xtal','Xtal','Aphex Twin','Ambient'],['burial-archangel','Archangel','Burial','UK Garage'],
 ['fourtet-two-thousand','Two Thousand and Seventeen','Four Tet','Electronic'],
 ['daft-veridis','Veridis Quo','Daft Punk','Electronic'],
 ['daft-around','Around the World','Daft Punk','House'],
 ['fred-delilah','Delilah (pull me out of this)','Fred again..','Electronic'],
 ['boc-roysgbiv','Roygbiv','Boards of Canada','Electronic']
];
const GENRE_FAMILIES = {
 '록·인디':`Rock|Alternative Rock|Classic Rock|Hard Rock|Soft Rock|Art Rock|Progressive Rock|Psychedelic Rock|Garage Rock|Glam Rock|Punk Rock|Pop Punk|Hardcore Punk|Post-Hardcore|Emo|Midwest Emo|Math Rock|Post-Rock|Post-Punk|New Wave|No Wave|Noise Rock|Shoegaze|Dream Pop|Noise Pop|Indie Rock|Indie Pop|Bedroom Pop|Jangle Pop|Britpop|Madchester|Grunge|Slowcore|Lo-fi Indie|Stoner Rock|Krautrock|Gothic Rock|Darkwave|Industrial Rock|Folk Rock|Surf Rock|Blues Rock|Southern Rock|Space Rock|Screamo|Skramz|Metalcore|Deathcore|Black Metal|Death Metal|Doom Metal|Thrash Metal|Heavy Metal|Nu Metal|Sludge Metal|Post-Metal|Symphonic Metal|Power Metal|Shoegaze Metal|Blackgaze`,
 '전자·댄스':`Electronic|House|Deep House|Chicago House|Acid House|Tech House|Progressive House|French House|Disco House|Tropical House|Afro House|Organic House|Electro House|Techno|Detroit Techno|Minimal Techno|Dub Techno|Hard Techno|Industrial Techno|Melodic Techno|Acid Techno|Trance|Psytrance|Goa Trance|Progressive Trance|Hardstyle|Gabber|Happy Hardcore|UK Garage|2-Step|Speed Garage|UK Bass|Bassline|Dubstep|Brostep|Riddim|Future Bass|Trap EDM|Drum and Bass|Liquid Drum and Bass|Jungle|Breakbeat|Big Beat|Breakcore|Footwork|Juke|Ghetto House|Electro|Electroclash|IDM|Glitch|Glitch Hop|Ambient|Dark Ambient|Drone|Ambient Techno|Downtempo|Trip Hop|Chillout|Balearic|Vaporwave|Future Funk|Synthwave|Retrowave|Darksynth|Synthpop|Electropop|Hyperpop|Microhouse|Minimal House|Electronica|Folktronica|Plunderphonics|Musique Concrète|Noise|Harsh Noise|Experimental Electronic|Sound Art|Disco|Italo Disco|Nu Disco`,
 '힙합·알앤비':`Hip Hop|Old School Hip Hop|Boom Bap|East Coast Hip Hop|West Coast Hip Hop|Southern Hip Hop|Jazz Rap|Alternative Hip Hop|Abstract Hip Hop|Experimental Hip Hop|Conscious Hip Hop|Underground Hip Hop|Cloud Rap|Trap|Drill|UK Drill|Chicago Drill|Grime|Lo-fi Hip Hop|Phonk|Memphis Rap|G-Funk|Instrumental Hip Hop|Korean Hip Hop|J-Hip Hop|R&B|Contemporary R&B|Alternative R&B|Neo Soul|Soul|Classic Soul|Northern Soul|Funk|P-Funk|Quiet Storm|New Jack Swing|Gospel|Motown|Disco Funk|Afrobeats|Amapiano|Afroswing`,
 '팝·세계':`Pop|Dance Pop|Art Pop|Chamber Pop|Baroque Pop|Sunshine Pop|Teen Pop|Electropop|Indie Pop|Power Pop|Sophisti-Pop|City Pop|Shibuya-kei|K-Pop|J-Pop|C-Pop|Cantopop|Mandopop|T-Pop|V-Pop|Latin Pop|Reggaeton|Dembow|Latin Trap|Bachata|Salsa|Merengue|Cumbia|Cumbia Sonidera|Cumbia Villera|Bossa Nova|Samba|MPB|Tropicalia|Forró|Flamenco|Fado|Chanson|Raï|Highlife|Afrobeat|Afrobeats|Kwaito|Soukous|Benga|Makossa|Juju|Qawwali|Bhangra|Ghazal|Carnatic|Hindustani|Bollywood|Klezmer|Balkan Brass|Reggae|Roots Reggae|Dub|Dancehall|Ska|Rocksteady|Lovers Rock|Soca|Calypso|Zouk|Kompa|Mbalax|Desert Blues|Tuareg Guitar|Anatolian Rock|Arab Pop|Arabic Trap`,
 '재즈·포크·클래식':`Jazz|Swing|Bebop|Hard Bop|Cool Jazz|Modal Jazz|Free Jazz|Spiritual Jazz|Jazz Fusion|Latin Jazz|Afro-Cuban Jazz|Nu Jazz|Jazz Funk|Vocal Jazz|Smooth Jazz|Big Band|Ragtime|Dixieland|Blues|Delta Blues|Chicago Blues|Electric Blues|Country Blues|Rhythm and Blues|Country|Alt-Country|Outlaw Country|Bluegrass|Americana|Folk|Traditional Folk|Indie Folk|Contemporary Folk|Folk Punk|Singer-Songwriter|Acoustic|Celtic Folk|Nordic Folk|Classical|Baroque|Romantic|Modern Classical|Contemporary Classical|Minimalism|Post-Minimalism|Neoclassical|Chamber Music|Opera|Choral|Orchestral|Film Score|Video Game Music|Library Music|New Age|Piano Solo|Ambient Piano`
};
/* [id, title, artist, genreLabel] — offline genre reference tracks (stored ids use the "v5-" prefix). */
const GENRE_REFERENCE_TRACKS = [
 ['jm-bells','The Bells','Jeff Mills','Detroit Techno'],
 ['juan-no-ufos','No UFO’s','Juan Atkins','Detroit Techno'],
 ['autechre-rae','Rae','Autechre','IDM'],
 ['boc-dayvan','Dayvan Cowboy','Boards of Canada','IDM'],
 ['basic-phylyps','Phylyps Trak II','Basic Channel','Dub Techno'],
 ['hood-minus','Minus','Robert Hood','Minimal Techno'],
 ['hawtin-spastik','Spastik','Plastikman','Minimal Techno'],
 ['goldie-inner-city','Inner City Life','Goldie','Drum and Bass'],
 ['ltj-horizons','Horizons','LTJ Bukem','Liquid Drum and Bass'],
 ['shyfx-original-nuttah','Original Nuttah','Shy FX','Jungle'],
 ['burial-archangel-v5','Archangel','Burial','UK Garage'],
 ['skream-midnight','Midnight Request Line','Skream','Dubstep'],
 ['rashad-feelin','Feelin','DJ Rashad','Footwork'],
 ['sophie-bipp','BIPP','SOPHIE','Hyperpop'],
 ['enos-airport','1/1','Brian Eno','Ambient'],
 ['phuture-acid','Acid Tracks','Phuture','Acid House'],
 ['daft-one','One More Time','Daft Punk','French House'],
 ['kerri-bar','Bar A Thym','Kerri Chandler','Deep House'],
 ['aphex-window-v5','Windowlicker','Aphex Twin','IDM'],
 ['venetian-hajnal','Hajnal','Venetian Snares','Breakcore']
];
const GENRE_ARTISTS = {
'K-Pop':'NewJeans|IU|aespa|LE SSERAFIM|SEVENTEEN','J-Pop':'Utada Hikaru|YOASOBI|Hikaru Utada','Pop':'Taylor Swift|Lorde|Robyn','Art Pop':'Björk|Kate Bush|FKA twigs','Indie Pop':'Alvvays|Clairo|The Marías','Bedroom Pop':'beabadoobee|Cavetown|Clairo','Dream Pop':'Cocteau Twins|Beach House|Mazzy Star','Shoegaze':'Slowdive|My Bloody Valentine|Ride','Noise Pop':'The Jesus and Mary Chain|A Place to Bury Strangers','Slowcore':'Low|Duster|Codeine','Indie Rock':'The Strokes|Arctic Monkeys|The National','Post-Rock':'Mogwai|Explosions in the Sky|Sigur Rós','Post-Punk':'Joy Division|Wire|Gang of Four','Krautrock':'CAN|Neu!|Kraftwerk','Math Rock':'American Football|Don Caballero|TTNG','Progressive Rock':'King Crimson|Yes|Genesis','Psychedelic Rock':'Tame Impala|Pink Floyd|The 13th Floor Elevators','Punk Rock':'Ramones|The Clash|Dead Kennedys','Grunge':'Nirvana|Soundgarden|Alice in Chains','Metalcore':'Converge|Killswitch Engage|Architects','Black Metal':'Mayhem|Darkthrone|Emperor','Death Metal':'Death|Morbid Angel|Cannibal Corpse','Doom Metal':'Candlemass|Electric Wizard|Sleep','Thrash Metal':'Metallica|Slayer|Megadeth','New Wave':'New Order|Talking Heads|Blondie','Darkwave':'Clan of Xymox|Boy Harsher|Lebanon Hanover','Gothic Rock':'The Cure|Bauhaus|Siouxsie and the Banshees',
'Electronic':'Aphex Twin|Four Tet|Boards of Canada','Electronica':'Four Tet|The Chemical Brothers|Caribou','IDM':'Aphex Twin|Autechre|Boards of Canada','Ambient':'Brian Eno|Stars of the Lid|Hiroshi Yoshimura','Dark Ambient':'Lustmord|Atrium Carceri|Tim Hecker','Drone':'Sunn O)))|Eliane Radigue|Tim Hecker','Ambient Techno':'The Orb|Biosphere|Global Communication','Downtempo':'Bonobo|Kruder & Dorfmeister|Thievery Corporation','Trip Hop':'Massive Attack|Portishead|Tricky','Glitch':'Alva Noto|Oval|Fennesz','Glitch Hop':'The Glitch Mob|edIT|Opiuo','Experimental Electronic':'Oneohtrix Point Never|Holly Herndon|Arca','Breakcore':'Venetian Snares|Igorrr|Machine Girl','Breakbeat':'The Chemical Brothers|The Prodigy|Plump DJs','Big Beat':'Fatboy Slim|The Chemical Brothers|The Prodigy','Drum and Bass':'Goldie|LTJ Bukem|Roni Size','Liquid Drum and Bass':'Calibre|High Contrast|London Elektricity','Jungle':'Shy FX|A Guy Called Gerald|4hero','UK Garage':'MJ Cole|Artful Dodger|Burial','2-Step':'Craig David|MJ Cole|Artful Dodger','Speed Garage':'Double 99|187 Lockdown|Tuff Jam','UK Bass':'Joy Orbison|Pearson Sound|Bicep','Dubstep':'Skream|Benga|Digital Mystikz','Brostep':'Skrillex|Zomboy|Excision','Future Bass':'Flume|San Holo|Illenium','House':'Frankie Knuckles|Kerri Chandler|Daft Punk','Chicago House':'Frankie Knuckles|Marshall Jefferson|Larry Heard','Deep House':'Larry Heard|Kerri Chandler|Moodymann','Acid House':'Phuture|DJ Pierre|A Guy Called Gerald','Tech House':'Green Velvet|Hot Since 82|Jamie Jones','French House':'Daft Punk|Cassius|Étienne de Crécy','Microhouse':'Ricardo Villalobos|Akufen|Jan Jelinek','Minimal House':'Ricardo Villalobos|Villalobos|Zip','Techno':'Jeff Mills|Carl Craig|Juan Atkins','Detroit Techno':'Juan Atkins|Derrick May|Kevin Saunderson','Dub Techno':'Basic Channel|DeepChord|Vainqueur','Minimal Techno':'Richie Hawtin|Robert Hood|Plastikman','Industrial Techno':'Perc|Ancient Methods|Paula Temple','Hard Techno':'Dax J|Amelie Lens|Charlotte de Witte','Melodic Techno':'Tale Of Us|Stephan Bodzin|ARTBAT','Acid Techno':'Hardfloor|Emmanuel Top|Chris Liberator','Trance':'Paul van Dyk|Armin van Buuren|Above & Beyond','Psytrance':'Infected Mushroom|Astrix|Ace Ventura','Goa Trance':'Astral Projection|Hallucinogen|Man With No Name','Hardstyle':'Headhunterz|Wildstylez|Noisecontrollers','Gabber':'Rotterdam Terror Corps|Neophyte|Angerfist','Happy Hardcore':'Scott Brown|DJ Hixxy|Darren Styles','Electro':'Drexciya|Afrika Bambaataa|Anthony Rother','Electroclash':'Miss Kittin|Fischerspooner|Peaches','Footwork':'DJ Rashad|RP Boo|DJ Spinn','Juke':'DJ Rashad|DJ Spinn|Traxman','Ghetto House':'DJ Deeon|DJ Funk|Paul Johnson','Vaporwave':'Macintosh Plus|Saint Pepsi|Windows96','Future Funk':'Yung Bae|Macross 82-99|Desired','Synthwave':'Kavinsky|Perturbator|The Midnight','Retrowave':'FM-84|Gunship|The Midnight','Darksynth':'Perturbator|Carpenter Brut|Dance With the Dead','Synthpop':'Depeche Mode|Pet Shop Boys|Erasure','Electropop':'CHVRCHES|Robyn|La Roux','Hyperpop':'100 gecs|SOPHIE|A. G. Cook','Musique Concrète':'Pierre Schaeffer|Pierre Henry|Luc Ferrari','Noise':'Merzbow|Wolf Eyes|Whitehouse',
'Hip Hop':'Nas|A Tribe Called Quest|Kendrick Lamar','Boom Bap':'Gang Starr|Wu-Tang Clan|Mobb Deep','Jazz Rap':'A Tribe Called Quest|Digable Planets|Nujabes','Abstract Hip Hop':'MF DOOM|Deltron 3030|Cannibal Ox','Alternative Hip Hop':'OutKast|Tyler The Creator|Little Simz','Conscious Hip Hop':'Common|Mos Def|Talib Kweli','Trap':'Future|Young Thug|Travis Scott','Drill':'Chief Keef|Pop Smoke|Fivio Foreign','Grime':'Skepta|Wiley|Dizzee Rascal','Lo-fi Hip Hop':'Nujabes|J Dilla|idealism','Phonk':'DJ Smokey|Soudiere|Kordhell','Korean Hip Hop':'Epik High|Beenzino|Dynamic Duo','R&B':'SZA|D’Angelo|Erykah Badu','Contemporary R&B':'SZA|Frank Ocean|H.E.R.','Alternative R&B':'Frank Ocean|Kelela|The Weeknd','Neo Soul':'Erykah Badu|D’Angelo|Jill Scott','Soul':'Aretha Franklin|Marvin Gaye|Otis Redding','Funk':'Parliament|Funkadelic|James Brown','Disco':'Donna Summer|Chic|Bee Gees','Nu Disco':'Purple Disco Machine|Todd Terje|Satin Jackets','Afrobeats':'Burna Boy|Wizkid|Tems','Amapiano':'Kabza De Small|DJ Maphorisa|Focalistic',
'Jazz':'Miles Davis|John Coltrane|Bill Evans','Bebop':'Charlie Parker|Dizzy Gillespie|Bud Powell','Hard Bop':'Art Blakey|Horace Silver|Clifford Brown','Cool Jazz':'Chet Baker|Dave Brubeck|Gerry Mulligan','Modal Jazz':'Miles Davis|John Coltrane|Herbie Hancock','Free Jazz':'Ornette Coleman|Cecil Taylor|Albert Ayler','Spiritual Jazz':'Pharoah Sanders|Alice Coltrane|Sun Ra','Jazz Fusion':'Weather Report|Return to Forever|Mahavishnu Orchestra','Nu Jazz':'The Cinematic Orchestra|Yussef Dayes|GoGo Penguin','Bossa Nova':'João Gilberto|Stan Getz|Astrud Gilberto','Samba':'Jorge Ben Jor|Beth Carvalho|Zeca Pagodinho','City Pop':'Mariya Takeuchi|Tatsuro Yamashita|Anri','Shibuya-kei':'Pizzicato Five|Cornelius|Flipper’s Guitar','Reggae':'Bob Marley|Peter Tosh|Jimmy Cliff','Dub':'King Tubby|Lee Scratch Perry|Scientist','Dancehall':'Sean Paul|Shabba Ranks|Beenie Man','Ska':'The Skatalites|Toots and the Maytals|The Specials','Reggaeton':'Bad Bunny|Daddy Yankee|J Balvin','Salsa':'Celia Cruz|Héctor Lavoe|Willie Colón','Cumbia':'Los Ángeles Azules|Celso Piña|Grupo Kual','Afrobeat':'Fela Kuti|Tony Allen|Antibalas','Folk':'Joni Mitchell|Joan Baez|Bob Dylan','Indie Folk':'Sufjan Stevens|Fleet Foxes|Bon Iver','Bluegrass':'Bill Monroe|Alison Krauss|Tony Rice','Classical':'Johann Sebastian Bach|Mozart|Beethoven','Baroque':'Johann Sebastian Bach|Vivaldi|Handel','Minimalism':'Philip Glass|Steve Reich|Terry Riley','Modern Classical':'Max Richter|Nils Frahm|Ólafur Arnalds','Film Score':'Hans Zimmer|John Williams|Ryuichi Sakamoto'
};
const GENRE_SONG_SEEDS = {"K-Pop":[["Ditto","NewJeans"],["Good Day","IU"],["Spring Day","BTS"],["Next Level","aespa"],["Love Dive","IVE"],["Gee","Girls’ Generation"]],"J-Pop":[["First Love","Hikaru Utada"],["Lemon","Kenshi Yonezu"],["Plastic Love","Mariya Takeuchi"],["Yoru ni Kakeru","YOASOBI"]],"Pop":[["Bad Romance","Lady Gaga"],["Billie Jean","Michael Jackson"],["Dancing On My Own","Robyn"]],"Dance Pop":[["Dancing On My Own","Robyn"],["Levitating","Dua Lipa"],["Toxic","Britney Spears"]],"Art Pop":[["Running Up That Hill","Kate Bush"],["Hyperballad","Björk"],["Cellophane","FKA twigs"]],"Indie Pop":[["Archie, Marry Me","Alvvays"],["Bags","Clairo"],["Nobody","Mitski"]],"Dream Pop":[["Heaven or Las Vegas","Cocteau Twins"],["Space Song","Beach House"],["Fade Into You","Mazzy Star"]],"Shoegaze":[["Only Shallow","My Bloody Valentine"],["When the Sun Hits","Slowdive"],["Vapour Trail","Ride"],["Sweetness and Light","Lush"]],"Noise Pop":[["Just Like Honey","The Jesus and Mary Chain"],["Star Roving","Slowdive"],["Kool Thing","Sonic Youth"]],"Indie Rock":[["Someday","The Strokes"],["505","Arctic Monkeys"],["Obstacle 1","Interpol"]],"Post-Punk":[["Disorder","Joy Division"],["Damaged Goods","Gang of Four"],["Marquee Moon","Television"]],"New Wave":[["Blue Monday","New Order"],["Once in a Lifetime","Talking Heads"],["Heart of Glass","Blondie"]],"Post-Rock":[["Mogwai Fear Satan","Mogwai"],["Your Hand in Mine","Explosions in the Sky"],["Svefn-g-englar","Sigur Rós"]],"Punk Rock":[["Blitzkrieg Bop","Ramones"],["London Calling","The Clash"],["Holiday in Cambodia","Dead Kennedys"]],"Grunge":[["Smells Like Teen Spirit","Nirvana"],["Black Hole Sun","Soundgarden"],["Would?","Alice in Chains"]],"Britpop":[["Common People","Pulp"],["Song 2","Blur"],["Wonderwall","Oasis"]],"Psychedelic Rock":[["Tomorrow Never Knows","The Beatles"],["Interstellar Overdrive","Pink Floyd"],["Elephant","Tame Impala"]],"Progressive Rock":[["Roundabout","Yes"],["21st Century Schizoid Man","King Crimson"],["Firth of Fifth","Genesis"]],"Krautrock":[["Hallogallo","Neu!"],["Vitamin C","Can"],["Autobahn","Kraftwerk"]],"Math Rock":[["Never Meant","American Football"],["The Peter Criss Jazz","Don Caballero"],["Cat Fantastic","TTNG"]],"Emo":[["Never Meant","American Football"],["The Middle","Jimmy Eat World"],["Cute Without the E (Cut from the Team)","Taking Back Sunday"]],"Black Metal":[["Freezing Moon","Mayhem"],["Transilvanian Hunger","Darkthrone"],["I Am the Black Wizards","Emperor"]],"Death Metal":[["Crystal Mountain","Death"],["Chapel of Ghouls","Morbid Angel"],["Hammer Smashed Face","Cannibal Corpse"]],"Doom Metal":[["Solitude","Candlemass"],["Funeralopolis","Electric Wizard"],["Dragonaut","Sleep"]],"Thrash Metal":[["Master of Puppets","Metallica"],["Raining Blood","Slayer"],["Holy Wars... The Punishment Due","Megadeth"]],"Metalcore":[["Concubine","Converge"],["My Curse","Killswitch Engage"],["Doomsday","Architects"]],"Hardcore Punk":[["Rise Above","Black Flag"],["Straight Edge","Minor Threat"],["Waiting Room","Fugazi"]],"Electronic":[["Windowlicker","Aphex Twin"],["Two Thousand and Seventeen","Four Tet"],["Roygbiv","Boards of Canada"]],"IDM":[["Windowlicker","Aphex Twin"],["Rae","Autechre"],["Roygbiv","Boards of Canada"],["Hajnal","Venetian Snares"]],"Ambient":[["1/1","Brian Eno"],["Green","Hiroshi Yoshimura"],["A Meaningful Moment Through a Meaning(less) Process","Stars of the Lid"]],"Ambient Techno":[["Little Fluffy Clouds","The Orb"],["Poa Alpina","Biosphere"],["5 23","Global Communication"]],"Dark Ambient":[["Heresy","Lustmord"],["Virgins","Tim Hecker"],["A Body of Water","Atrium Carceri"]],"Drone":[["The Tired Sounds of Stars of the Lid","Stars of the Lid"],["The Sun Rising","Sunn O)))"],["Trilogie de la Mort","Eliane Radigue"]],"Glitch":[["Errors of the Human Body","Alva Noto"],["Ovalprocess","Oval"],["Endless Summer","Fennesz"]],"Breakcore":[["Hajnal","Venetian Snares"],["Fantaisie Impromptu","Igorrr"],["Athoth a Go!! Go!!","Machine Girl"]],"Breakbeat":[["Block Rockin’ Beats","The Chemical Brothers"],["Smack My Bitch Up","The Prodigy"],["Push Up","Freestylers"]],"Big Beat":[["The Rockafeller Skank","Fatboy Slim"],["Block Rockin’ Beats","The Chemical Brothers"],["Firestarter","The Prodigy"]],"Downtempo":[["Kiara","Bonobo"],["Lebanese Blonde","Thievery Corporation"],["High Noon","Kruder & Dorfmeister"]],"Trip Hop":[["Teardrop","Massive Attack"],["Glory Box","Portishead"],["Hell Is Round the Corner","Tricky"]],"House":[["Your Love","Frankie Knuckles"],["One More Time","Daft Punk"],["Bar A Thym","Kerri Chandler"]],"Chicago House":[["Your Love","Frankie Knuckles"],["Move Your Body","Marshall Jefferson"],["Can You Feel It","Mr. Fingers"]],"Deep House":[["Can You Feel It","Mr. Fingers"],["Bar A Thym","Kerri Chandler"],["Shades of Jae","Moodymann"]],"French House":[["One More Time","Daft Punk"],["1999","Cassius"],["Prix Choc","Étienne de Crécy"]],"Acid House":[["Acid Tracks","Phuture"],["Voodoo Ray","A Guy Called Gerald"],["The Creator","DJ Pierre"]],"Tech House":[["Flash","Green Velvet"],["Bigger Than Prince","Green Velvet"],["Cola","CamelPhat"]],"Microhouse":[["Easy Lee","Ricardo Villalobos"],["Deck the House","Akufen"],["Loop-Finding-Jazz-Records","Jan Jelinek"]],"Techno":[["The Bells","Jeff Mills"],["Strings of Life","Derrick May"],["No UFOs","Model 500"]],"Detroit Techno":[["No UFOs","Model 500"],["Strings of Life","Rhythim Is Rhythim"],["The Bells","Jeff Mills"],["Big Fun","Inner City"]],"Minimal Techno":[["Spastik","Plastikman"],["Minus","Robert Hood"],["Phylyps Trak II","Basic Channel"]],"Dub Techno":[["Phylyps Trak II","Basic Channel"],["Hash-Bar Loops","DeepChord"],["Vainqueur 1","Vainqueur"]],"Industrial Techno":[["Look What Your Love Has Done To Me","Perc"],["Black Site","Ancient Methods"],["Gegen","Paula Temple"]],"Hard Techno":[["Escape the System","Dax J"],["Higher","Amelie Lens"],["Selected","Charlotte de Witte"]],"Trance":[["For an Angel","Paul van Dyk"],["Communication","Armin van Buuren"],["Sun & Moon","Above & Beyond"]],"Psytrance":[["Becoming Insane","Infected Mushroom"],["Deep Jungle Walk","Astrix"],["The World That You Know","Ace Ventura"]],"Goa Trance":[["Mahadeva","Astral Projection"],["LSD","Hallucinogen"],["Teleport","Man With No Name"]],"Hardstyle":[["Dragonborn","Headhunterz"],["Year of Summer","Wildstylez"],["So High","Noisecontrollers"]],"Electro":[["Clear","Cybotron"],["Planet Rock","Afrika Bambaataa"],["Wavejumper","Drexciya"]],"Electroclash":[["Frank Sinatra","Miss Kittin & The Hacker"],["Emerge","Fischerspooner"],["Fuck the Pain Away","Peaches"]],"Drum and Bass":[["Inner City Life","Goldie"],["Brown Paper Bag","Roni Size / Reprazent"],["Horizons","LTJ Bukem"]],"Liquid Drum and Bass":[["Even If","Calibre"],["If We Ever","High Contrast"],["Just One Second","London Elektricity"]],"Jungle":[["Original Nuttah","Shy FX"],["Demon’s Theme","LTJ Bukem"],["Valley of the Shadows","Origin Unknown"]],"UK Garage":[["Sincere","MJ Cole"],["Re-Rewind","Artful Dodger"],["Archangel","Burial"]],"2-Step":[["Re-Rewind","Artful Dodger"],["Sincere","MJ Cole"],["Fill Me In","Craig David"]],"Dubstep":[["Midnight Request Line","Skream"],["Night","Benga & Coki"],["Anti War Dub","Digital Mystikz"]],"Footwork":[["Feelin","DJ Rashad"],["Baby Come On","RP Boo"],["Double Cup","DJ Rashad"]],"Future Bass":[["Never Be Like You","Flume"],["Light","San Holo"],["Fractures","Illenium"]],"Hyperpop":[["BIPP","SOPHIE"],["money machine","100 gecs"],["Vroom Vroom","Charli XCX"]],"Synthwave":[["Nightcall","Kavinsky"],["A Real Hero","College & Electric Youth"],["Days of Thunder","The Midnight"]],"Synthpop":[["Enjoy the Silence","Depeche Mode"],["Blue Monday","New Order"],["Smalltown Boy","Bronski Beat"]],"City Pop":[["Plastic Love","Mariya Takeuchi"],["Stay With Me","Miki Matsubara"],["Sparkle","Tatsuro Yamashita"]],"Hip Hop":[["N.Y. State of Mind","Nas"],["Doomsday","MF DOOM"],["Electric Relaxation","A Tribe Called Quest"]],"Korean Hip Hop":[["It G Ma","Keith Ape"],["Born Hater","Epik High"],["Indigo","JUSTHIS, Kid Milli, NO:EL, Young B"]],"Boom Bap":[["N.Y. State of Mind","Nas"],["Mass Appeal","Gang Starr"],["Shook Ones, Pt. II","Mobb Deep"]],"Jazz Rap":[["Electric Relaxation","A Tribe Called Quest"],["Rebirth of Slick (Cool Like Dat)","Digable Planets"],["They Reminisce Over You (T.R.O.Y.)","Pete Rock & CL Smooth"]],"Trap":[["March Madness","Future"],["Antidote","Travis Scott"],["Bad and Boujee","Migos"]],"Cloud Rap":[["Ginseng Strip 2002","Yung Lean"],["Palace","A$AP Rocky"],["I’m God","Clams Casino"]],"Grime":[["Shutdown","Skepta"],["Wot Do U Call It?","Wiley"],["I Luv U","Dizzee Rascal"]],"R&B":[["No Scrubs","TLC"],["We Belong Together","Mariah Carey"],["Crazy in Love","Beyoncé"]],"Contemporary R&B":[["Snooze","SZA"],["Focus","H.E.R."],["Thinkin Bout You","Frank Ocean"]],"Alternative R&B":[["The Hills","The Weeknd"],["Cellophane","FKA twigs"],["Nights","Frank Ocean"]],"Neo Soul":[["On & On","Erykah Badu"],["Untitled (How Does It Feel)","D’Angelo"],["Get You","Daniel Caesar"]],"Funk":[["Give Up the Funk (Tear the Roof off the Sucker)","Parliament"],["Superstition","Stevie Wonder"],["Cissy Strut","The Meters"]],"Soul":[["A Change Is Gonna Come","Sam Cooke"],["Respect","Aretha Franklin"],["What’s Going On","Marvin Gaye"]],"Disco":[["I Feel Love","Donna Summer"],["Le Freak","Chic"],["You Make Me Feel (Mighty Real)","Sylvester"]],"Jazz":[["So What","Miles Davis"],["Take Five","The Dave Brubeck Quartet"],["My Favorite Things","John Coltrane"]],"Bebop":[["Ko-Ko","Charlie Parker"],["A Night in Tunisia","Dizzy Gillespie"],["Salt Peanuts","Charlie Parker & Dizzy Gillespie"]],"Modal Jazz":[["So What","Miles Davis"],["Impressions","John Coltrane"],["Maiden Voyage","Herbie Hancock"]],"Free Jazz":[["Free Jazz","Ornette Coleman"],["Ghosts","Albert Ayler"],["The Creator Has a Master Plan","Pharoah Sanders"]],"Jazz Fusion":[["Birds of Fire","Mahavishnu Orchestra"],["Chameleon","Herbie Hancock"],["Spain","Chick Corea"]],"Bossa Nova":[["Chega de Saudade","João Gilberto"],["The Girl from Ipanema","Stan Getz & João Gilberto"],["Wave","Antônio Carlos Jobim"]],"Samba":[["Mas Que Nada","Jorge Ben Jor"],["Não Deixe o Samba Morrer","Alcione"],["Samba de Uma Nota Só","Antônio Carlos Jobim"]],"Reggae":[["Three Little Birds","Bob Marley & The Wailers"],["54-46 Was My Number","Toots and the Maytals"],["Pressure Drop","Toots and the Maytals"]],"Dub":[["King Tubby Meets Rockers Uptown","Augustus Pablo"],["Police and Thieves","Lee Scratch Perry"],["Super Ape","The Upsetters"]],"Afrobeat":[["Water No Get Enemy","Fela Kuti"],["Zombie","Fela Kuti"],["Expensive Shit","Fela Kuti"]],"Afrobeats":[["Essence","Wizkid feat. Tems"],["Calm Down","Rema"],["Last Last","Burna Boy"]],"Amapiano":[["Sponono","Kabza De Small"],["John Wick","De Mthuda"],["Banyana","DJ Maphorisa"]],"Latin Pop":[["Hips Don’t Lie","Shakira"],["Despacito","Luis Fonsi"],["Vivir Mi Vida","Marc Anthony"]],"Reggaeton":[["Gasolina","Daddy Yankee"],["Dákiti","Bad Bunny"],["Dile","Don Omar"]],"Folk":[["Blowin’ in the Wind","Bob Dylan"],["Both Sides Now","Joni Mitchell"],["The Sound of Silence","Simon & Garfunkel"]],"Indie Folk":[["Holocene","Bon Iver"],["Mykonos","Fleet Foxes"],["New Slang","The Shins"]],"Country":[["Jolene","Dolly Parton"],["Ring of Fire","Johnny Cash"],["Take Me Home, Country Roads","John Denver"]],"Bluegrass":[["Foggy Mountain Breakdown","Flatt & Scruggs"],["Man of Constant Sorrow","The Soggy Bottom Boys"],["The Lucky One","Alison Krauss & Union Station"]],"Classical":[["Clair de lune","Claude Debussy"],["The Four Seasons: Spring","Antonio Vivaldi"],["Symphony No. 5","Ludwig van Beethoven"]],"Baroque":[["Goldberg Variations: Aria","Johann Sebastian Bach"],["The Four Seasons: Spring","Antonio Vivaldi"],["Music for the Royal Fireworks","George Frideric Handel"]],"Minimalism":[["Music for 18 Musicians","Steve Reich"],["Glassworks: Opening","Philip Glass"],["In C","Terry Riley"]]};
const GENRE_RELATIONS = {"K-Pop":[["Dance Pop","편곡에서 자주 교차"],["Contemporary R&B","보컬·그루브의 영향"],["Electropop","신시사이저 중심 팝"],["Korean Hip Hop","랩과 제작 문화가 교차"]],"J-Pop":[["City Pop","일본 대중음악의 역사적 흐름"],["Synthpop","전자악기 중심 팝"],["Art Pop","실험적 팝의 교차"]],"IDM":[["Glitch","전자음의 분절·실험"],["Ambient Techno","1990년대 전자음악의 교차"],["Breakcore","복잡한 브레이크비트 실험"]],"Electronic":[["House","댄스 음악의 한 갈래"],["Techno","댄스 음악의 한 갈래"],["Ambient","비트 없는 전자음악"],["IDM","실험적인 전자 리듬"]],"House":[["Chicago House","시카고에서 형성된 초기 흐름"],["Deep House","하위 흐름"],["Acid House","303 베이스의 하위 흐름"],["French House","필터·샘플 기반 하위 흐름"]],"Chicago House":[["House","출발점"],["Deep House","하위 흐름"],["Acid House","지역과 시대가 겹침"]],"Deep House":[["House","상위 장르"],["Chicago House","초기 하우스 영향"],["Microhouse","더 미니멀한 접점"]],"French House":[["House","상위 장르"],["Disco","샘플링·그루브의 영향"],["Dance Pop","팝과의 교차"]],"Techno":[["Detroit Techno","디트로이트에서 형성된 초기 흐름"],["Minimal Techno","반복과 축소의 실험"],["Dub Techno","더브의 공간감 결합"],["Industrial Techno","강한 질감의 하위 흐름"]],"Detroit Techno":[["Techno","발생의 중심"],["Electro","디트로이트 전자음악의 계보"],["Chicago House","동시대 클럽문화의 교류"]],"Dub Techno":[["Techno","상위 장르"],["Minimal Techno","반복과 최소한의 구성"],["Ambient Techno","공간감이 겹침"]],"Minimal Techno":[["Techno","상위 장르"],["Microhouse","미니멀한 반복의 교차"],["Dub Techno","음향 처리의 접점"]],"Ambient":[["Ambient Techno","앰비언트와 테크노의 결합"],["Dark Ambient","어두운 분위기의 하위 흐름"],["Drone","지속음의 강조"]],"Ambient Techno":[["Ambient","공간·음색의 영향"],["Techno","반복적인 전자 리듬"],["IDM","1990년대 실험적 접점"]],"Glitch":[["IDM","디지털 오류 음향의 활용"],["Experimental Electronic","실험적 전자음악"],["Ambient","질감 중심의 접점"]],"Drum and Bass":[["Jungle","역사적 전신"],["Liquid Drum and Bass","멜로디 중심의 하위 흐름"],["Breakbeat","브레이크비트의 계보"]],"Liquid Drum and Bass":[["Drum and Bass","상위 장르"],["Jungle","리듬의 기원"]],"Jungle":[["Drum and Bass","발전한 계보"],["Breakbeat","브레이크비트의 뿌리"],["UK Garage","영국 클럽문화에서 교차"]],"UK Garage":[["2-Step","리듬 구조의 하위 흐름"],["House","영국에서 재해석된 하우스"],["Dubstep","발전한 계보"],["Jungle","영국 베이스음악의 접점"]],"2-Step":[["UK Garage","하위 흐름"],["Dubstep","리듬적 계보"],["Contemporary R&B","보컬 편곡의 영향"]],"Dubstep":[["UK Garage","역사적 계보"],["2-Step","리듬의 뿌리"],["UK Bass","후대의 넓은 베이스음악"]],"Breakcore":[["IDM","복잡한 리듬 실험"],["Jungle","브레이크비트의 기원"],["Hardcore Punk","강도만 유사, 계보는 별개"]],"Footwork":[["Juke","시카고 클럽문화의 계보"],["Chicago House","지역적 전통"],["Drum and Bass","리듬 교류"]],"Shoegaze":[["Dream Pop","겹치는 몽환적인 음향"],["Noise Pop","소음과 멜로디의 결합"],["Post-Rock","기타의 음향 실험"]],"Dream Pop":[["Shoegaze","겹치는 몽환적인 음향"],["Indie Pop","멜로디 중심의 접점"],["Ambient","공간감과 질감의 공통점"]],"Indie Rock":[["Post-Punk","역사적 영향"],["Dream Pop","인디 음악의 하위 흐름"],["Shoegaze","독립 록 장면의 교류"]],"Post-Punk":[["New Wave","1970년대 후반의 공통된 출발"],["Indie Rock","후대에 준 영향"],["Gothic Rock","어두운 하위 흐름"]],"Post-Rock":[["Ambient","긴 호흡의 공간감"],["Shoegaze","기타 음향의 실험"],["Math Rock","록 구조의 실험"]],"Grunge":[["Alternative Rock","상위 흐름"],["Indie Rock","독립 록의 공통된 뿌리"],["Punk Rock","에너지와 태도의 영향"]],"Hip Hop":[["Boom Bap","드럼 중심의 하위 흐름"],["Jazz Rap","재즈 샘플의 결합"],["Trap","미국 남부에서 발전한 하위 흐름"],["Korean Hip Hop","지역화된 흐름"]],"Korean Hip Hop":[["Hip Hop","상위 문화"],["Trap","동시대 제작 방식"],["Boom Bap","고전 비트 스타일"]],"Boom Bap":[["Hip Hop","상위 장르"],["Jazz Rap","재즈 샘플 기반의 접점"]],"Jazz Rap":[["Hip Hop","상위 장르"],["Jazz","리듬·샘플·화성의 영향"],["Boom Bap","비트 스타일의 교차"]],"Trip Hop":[["Hip Hop","비트와 샘플링의 영향"],["Downtempo","느린 비트의 공통점"],["Dub","공간과 베이스의 영향"]],"R&B":[["Contemporary R&B","후대의 팝과 교차"],["Soul","역사적 뿌리"],["Neo Soul","복고적 해석"]],"Neo Soul":[["Soul","계보"],["Contemporary R&B","동시대 R&B 교차"],["Jazz","화성의 영향"]],"Jazz":[["Bebop","1940년대의 하위 흐름"],["Modal Jazz","화성적 접근의 전환"],["Free Jazz","즉흥의 확장"],["Jazz Fusion","록·펑크와의 결합"]],"Jazz Fusion":[["Jazz","상위 장르"],["Funk","리듬의 영향"],["Progressive Rock","록 사운드의 결합"]],"Bossa Nova":[["Samba","리듬적 기원"],["Jazz","화성적 영향"]],"Soul":[["R&B","역사적 연결"],["Funk","그루브 중심의 파생"],["Neo Soul","후대의 재해석"]],"Disco":[["House","직접적 영향"],["French House","샘플링의 원천"],["Funk","그루브의 뿌리"]],"Afrobeat":[["Jazz","즉흥과 악기 편성의 교류"],["Funk","리듬 기반의 결합"]],"Afrobeats":[["Amapiano","아프리카 현대 팝의 교류"],["Dance Pop","대중음악적 교차"]],"City Pop":[["J-Pop","일본 대중음악의 맥락"],["Disco","편곡·리듬의 영향"],["Funk","그루브의 영향"]],"Hyperpop":[["Electropop","팝 전자음향의 과장"],["Experimental Electronic","음향 실험"],["Dance Pop","대중적인 팝 리듬"]],"Reggaeton":[["Dancehall","리듬의 계보"],["Latin Pop","대중음악의 교차"],["Dembow","리듬적 핵심"]]};
const GENRE_NAME_ALIASES = {'Drum & Bass':'Drum and Bass','Hip-Hop':'Hip Hop','Neo-Soul':'Neo Soul','K-pop':'K-Pop','Intelligent Dance Music':'IDM','Contemporary R&B':'Contemporary R&B'};
const DAILY_QUESTIONS = [{"text":"오늘 하루를 닮은 노래는?","kind":"memory"},{"text":"평소 듣지 않는 장르에서 한 곡을 골라본다면?","kind":"discover"},{"text":"처음보다 지금 더 좋아하는 곡은?","kind":"taste"},{"text":"다른 사람의 빛에서 발견한 음악 중 가장 마음에 든 곡은?","kind":"connect"},{"text":"밤에 혼자 듣고 싶은 노래는?","kind":"memory"},{"text":"제목만 보고 궁금해진 노래는?","kind":"discover"},{"text":"누군가에게 꼭 들려주고 싶은 노래는?","kind":"connect"},{"text":"가장 좋아하는 목소리가 담긴 노래는?","kind":"taste"},{"text":"한 번도 들어보지 않은 나라의 음악을 골라본다면?","kind":"discover"},{"text":"좋아하는 장르를 처음 알게 해준 곡은?","kind":"taste"},{"text":"여행을 떠날 때 틀고 싶은 노래는?","kind":"memory"},{"text":"평소 즐겨 듣지 않는 악기가 중심이 되는 곡은?","kind":"discover"},{"text":"리듬 때문에 다시 듣게 되는 곡은?","kind":"taste"},{"text":"누군가의 추천으로 새롭게 발견한 음악은?","kind":"connect"},{"text":"비 오는 날 떠오르는 음악은?","kind":"memory"},{"text":"처음 듣는 아티스트의 노래를 하나 골라본다면?","kind":"discover"},{"text":"특정 장소가 떠오르는 노래는?","kind":"memory"},{"text":"최근 가장 많이 반복한 곡은?","kind":"taste"},{"text":"나와 취향이 다른 사람에게 추천받고 싶은 노래는?","kind":"connect"},{"text":"가사가 없어도 끝까지 듣고 싶은 음악은?","kind":"discover"},{"text":"악기 소리가 특별히 좋은 곡은?","kind":"taste"},{"text":"한 번도 찾아보지 않았던 장르에서 발견한 곡은?","kind":"discover"},{"text":"무대에서 직접 듣고 싶은 곡은?","kind":"memory"},{"text":"다른 사람이 좋아하는 이유를 알고 싶어진 곡은?","kind":"connect"},{"text":"오래전에 좋아했던 노래는?","kind":"memory"},{"text":"낯설지만 자꾸 귀에 남는 소리가 담긴 곡은?","kind":"discover"},{"text":"오늘의 풍경과 어울리는 음악은?","kind":"memory"},{"text":"내 취향과 정반대라고 느껴지는 노래는?","kind":"discover"},{"text":"최근 새로 발견한 아티스트의 노래는?","kind":"taste"},{"text":"누군가와 함께 들었을 때 더 좋았던 음악은?","kind":"connect"},{"text":"처음에는 이해하지 못했지만 다시 듣고 싶어진 곡은?","kind":"discover"},{"text":"지금 나의 음악 세계를 대표하는 곡은?","kind":"taste"}];
const ARTIST_STYLE_BRIDGES = {
 'Contemporary R&B':['Ariana Grande','The Weeknd','george','죠지','DEAN','SZA','H.E.R.','Khalid','Giveon','Crush','크러쉬'],
 'Alternative R&B':['The Weeknd','Frank Ocean','SZA','DEAN','Kelela','Colde','오프온오프'],
 'Dream Pop':['Beach House','Cocteau Twins','Mazzy Star','Slowdive'],
 'Shoegaze':['Slowdive','My Bloody Valentine','Ride','Alvvays'],
 'Electropop':['Robyn','CHVRCHES','Charli xcx','Grimes','Caroline Polachek'],
 'Experimental Electronic':['KIRARA','키라라','Aphex Twin','Autechre','Oneohtrix Point Never'],
 'Neo Soul':['Erykah Badu','D’Angelo','Jill Scott','Cleo Sol']
};
const COLOR_LEGEND = [
 {id:'electronic',label:'전자음악',color:'#27a6cb'},
 {id:'rock',label:'록 · 인디',color:'#e77943'},
 {id:'pop',label:'팝 · 발라드',color:'#e35e9e'},
 {id:'hip',label:'힙합',color:'#8760b9'},
 {id:'jazz',label:'재즈 · 소울 · R&B',color:'#d3a63b'},
 {id:'general',label:'클래식 · 포크 · 그 외',color:'#62a980'},
 {id:'unknown',label:'장르 확인 중',color:'#9c9c9c'}
];
const GENRE_FAMILY_PATTERNS = [
 // Treat hybrid styles by their exact musical context before general words.
 ['electronic',/\b(?:trap edm|edm trap|electronic trap|electronic dance|trip hop|synthwave|synth wave|synthpop electronic|future bass|drum and bass|drum n bass|dnb|uk garage|speed garage|2 step|dubstep|riddim dubstep|house|techno|electro|electronica|electronic|ambient|idm|trance|jungle|breakbeat|footwork|juke|bassline|chillwave|vaporwave|downtempo|hardstyle|garage|glitch|big beat|dance music|disco house|synthwave|psytrance)\b|전자음악|일렉트로닉|테크노|하우스|앰비언트|덥스텝/],
 ['pop',/\b(?:indie pop|dream pop|synth pop|synthpop|chamber pop|art pop|electropop|electro pop|bedroom pop|city pop|dance pop|k pop|j pop|c pop|t pop|v pop|pop rock|pop punk|ballad|power pop|sophisti pop|pop)\b|케이팝|아이돌|발라드|팝/],
 ['hip',/\b(?:hip hop|hiphop|rap|trap|drill|grime|boom bap|cloud rap|phonk|gangsta rap|g funk)\b|힙합|랩|트랩|드릴/],
 ['rock',/\b(?:rock|indie rock|alternative rock|shoegaze|punk|post punk|grunge|metal|hardcore|emo|post rock|math rock|britpop|new wave|dream rock)\b|록|락|슈게이즈|메탈|펑크록/],
 ['jazz',/\b(?:jazz|soul|neo soul|r and b|rnb|rhythm and blues|r b|funk|funky soul|blues|bebop|bossa nova|gospel|motown)\b|재즈|소울|알앤비|리듬 앤 블루스|블루스/],
 ['general',/\b(?:classical|orchestral|baroque|opera|folk|indie folk|traditional|country|bluegrass|reggae|dub reggae|dancehall|ska|latin|salsa|cumbia|bachata|afrobeat|afrobeats|highlife|flamenco|bhangra|qawwali|world music|sound art|experimental music|ambient folk|new age)\b|클래식|국악|민요|포크|컨트리|레게|살사|월드뮤직/]
];
const GENRE_GROUPS = [
 ['전자·댄스','전자음악'],['팝·세계','팝 · 월드'],['힙합·알앤비','힙합 · R&B'],
 ['록·인디','록 · 인디'],['재즈·포크·클래식','재즈 · 클래식 · 어쿠스틱'],['다른 장르','그 외 장르']
];
const FOLDER_SWATCHES = ['#B5EDAC','#F4DB64','#F1A6D0','#B7C9D9','#A68BCF'];

/* Korean spellings → catalogue artist names (Apple Music / Spotify). Merged into SEARCH_ALIASES.
   Covers artists whose store name is in Latin letters, and foreign artists typed in Hangul. */
const ARTIST_NAMES_KO = {
  // Korean solo / bands / hip-hop / R&B
  '이하이': 'LEEHI', '악동뮤지션': 'AKMU', '볼빨간사춘기': 'BOL4', '볼빨간 사춘기': 'BOL4', '장범준': 'Jang Beom June',
  '십센치': '10CM', '10센치': '10CM', '성시경': 'Sung Si Kyung', '박효신': 'Park Hyo Shin', '김광석': 'Kim Kwang Seok',
  '이소라': 'Lee Sora', '윤하': 'YOUNHA', '폴킴': 'Paul Kim', '정승환': 'Jung Seung Hwan', '케이윌': 'K.will',
  '임재범': 'Yim Jae Beom', '이적': 'Lee Juck', '김동률': 'Kim Dong Ryul', '토이': 'Toy', '유재하': 'Yoo Jae Ha',
  '자우림': 'Jaurim', '넬': 'NELL', '검정치마': 'The Black Skirts', '새소년': 'SE SO NEON', '실리카겔': 'Silica Gel',
  '쏜애플': 'THORNAPPLE', '데이식스': 'DAY6', '데이 식스': 'DAY6', '엔플라잉': 'N.Flying', '루시': 'LUCY',
  '카더가든': 'Car, the garden', '선우정아': 'Sunwoojunga', '김사월': 'Kim Sawol', '이랑': 'Lang Lee', '가을방학': 'Autumn Vacation',
  '브로콜리너마저': 'Broccoli, you too?', '페퍼톤스': 'Peppertones', '언니네 이발관': 'Sister\'s Barbershop', '9와 숫자들': '9 and the Numbers',
  '딘': 'DEAN', '자이언티': 'Zion.T', '지코': 'ZICO', '빈지노': 'Beenzino', '에픽하이': 'Epik High', '다이나믹듀오': 'Dynamic Duo',
  '다이나믹 듀오': 'Dynamic Duo', '박재범': 'Jay Park', '로꼬': 'Loco', '그레이': 'GRAY', '사이먼 도미닉': 'Simon Dominic',
  '쌈디': 'Simon Dominic', '창모': 'CHANGMO', '이센스': 'E SENS', '도끼': 'Dok2', '더콰이엇': 'The Quiett', '키드밀리': 'Kid Milli',
  '저스디스': 'JUSTHIS', '애쉬 아일랜드': 'ASH ISLAND', 'pH-1': 'pH-1', '식케이': 'Sik-K', '릴보이': 'lIlBOI', '비오': 'BE\'O',
  '헤이즈': 'Heize', '백현': 'BAEKHYUN', '태민': 'TAEMIN', '키': 'KEY', '종현': 'JONGHYUN', '온유': 'ONEW', '카이': 'KAI',
  '청하': 'CHUNG HA', '선미': 'SUNMI', '화사': 'Hwa Sa', '태양': 'TAEYANG', '지수': 'JISOO', '제니': 'JENNIE', '로제': 'ROSÉ',
  '리사': 'LISA', '정국': 'Jung Kook', '지민': 'Jimin', '뷔': 'V', '슈가': 'SUGA', '어거스트디': 'Agust D', '제이홉': 'j-hope',
  '진': 'Jin', '알엠': 'RM', '죠지': 'George', '오프온오프': 'offonoff', '콜드': 'Colde', '우원재': 'Woo Won Jae', '기리보이': 'Giriboy',
  '오혁': 'OHHYUK', '이무진': 'Lee Mujin', '김필': 'Kim Feel', '권진아': 'Kwon Jin Ah', '정은지': 'Jung Eun Ji', '아이브': 'IVE',
  '로이킴': 'Roy Kim', '에일리': 'Ailee', '거미': 'Gummy', '백지영': 'Baek Z Young', '이선희': 'Lee Sun Hee', '조용필': 'Cho Yong Pil',
  '서태지': 'Seo Taiji', '서태지와 아이들': 'Seo Taiji and Boys', '산울림': 'Sanullim', '신중현': 'Shin Joong Hyun', '김현철': 'Kim Hyun Chul',
  '임영웅': 'Lim Young Woong', '송가인': 'Song Ga In', '이찬원': 'Lee Chan Won', '장윤정': 'Jang Yoon Jeong', '홍진영': 'Hong Jin Young',
  '나얼': 'Naul', '브라운아이드소울': 'Brown Eyed Soul', '브라운 아이드 소울': 'Brown Eyed Soul', '버즈': 'Buzz', '노을': 'Noel',
  '멜로망스': 'MeloMance', '어반자카파': 'Urban Zakapa', '스탠딩에그': 'Standing Egg', '소란': 'SORAN', '옥상달빛': 'OKDAL',
  '안예은': 'Ahn Ye Eun', '최유리': 'Choi Yu Ree', '너드커넥션': 'Nerd Connection', '한로로': 'HANRORO', '터치드': 'TOUCHED',
  // K-pop groups
  '트와이스': 'TWICE', '레드벨벳': 'Red Velvet', '마마무': 'MAMAMOO', '여자친구': 'GFRIEND', '오마이걸': 'OH MY GIRL',
  '있지': 'ITZY', '엔믹스': 'NMIXX', '케플러': 'Kep1er', '아이들': '(G)I-DLE', '여자아이들': '(G)I-DLE', '여자)아이들': '(G)I-DLE',
  '스테이씨': 'STAYC', '프로미스나인': 'fromis_9', '우주소녀': 'WJSN', '소녀시대': 'Girls\' Generation', '원더걸스': 'Wonder Girls',
  '투애니원': '2NE1', '카라': 'KARA', '에이핑크': 'Apink', '씨스타': 'SISTAR', '키스오브라이프': 'KISS OF LIFE', '베이비몬스터': 'BABYMONSTER',
  '아일릿': 'ILLIT', '키키': 'KiiiKiii', '하츠투하츠': 'Hearts2Hearts', '트리플에스': 'tripleS', '이달의 소녀': 'LOONA', '비비지': 'VIVIZ',
  '스트레이키즈': 'Stray Kids', '스트레이 키즈': 'Stray Kids', '엔하이픈': 'ENHYPEN', '투바투': 'TOMORROW X TOGETHER', '더보이즈': 'THE BOYZ',
  '몬스타엑스': 'MONSTA X', '엔시티 127': 'NCT 127', '엔시티127': 'NCT 127', '엔시티 드림': 'NCT DREAM', '엔시티드림': 'NCT DREAM',
  '라이즈': 'RIIZE', '보이넥스트도어': 'BOYNEXTDOOR', '제로베이스원': 'ZEROBASEONE', '트레저': 'TREASURE', '아스트로': 'ASTRO',
  '갓세븐': 'GOT7', '위너': 'WINNER', '아이콘': 'iKON', '인피니트': 'INFINITE', '비스트': 'BEAST', '하이라이트': 'Highlight',
  '동방신기': 'TVXQ!', '슈퍼주니어': 'SUPER JUNIOR', '투피엠': '2PM', '비투비': 'BTOB', '세븐틴': 'SEVENTEEN', '피원하모니': 'P1Harmony',
  '에이티즈': 'ATEEZ', '크래비티': 'CRAVITY', '플레이브': 'PLAVE', '빅뱅': 'BIGBANG', '샤이니': 'SHINee', '엑소': 'EXO',
  '르세라핌': 'LE SSERAFIM', '에스파': 'aespa', '뉴진스': 'NewJeans', '블랙핑크': 'BLACKPINK',
  // Foreign artists in Hangul
  '위켄드': 'The Weeknd', '테일러스위프트': 'Taylor Swift', '빌리아일리시': 'Billie Eilish', '아리아나그란데': 'Ariana Grande',
  '브루노마스': 'Bruno Mars', '에드시런': 'Ed Sheeran', '에드 시런': 'Ed Sheeran', '저스틴비버': 'Justin Bieber', '저스틴 비버': 'Justin Bieber',
  '두아리파': 'Dua Lipa', '두아 리파': 'Dua Lipa', '올리비아로드리고': 'Olivia Rodrigo', '올리비아 로드리고': 'Olivia Rodrigo',
  '해리스타일스': 'Harry Styles', '해리 스타일스': 'Harry Styles', '레이디가가': 'Lady Gaga', '레이디 가가': 'Lady Gaga',
  '비욘세': 'Beyoncé', '리한나': 'Rihanna', '드레이크': 'Drake', '켄드릭라마': 'Kendrick Lamar', '트래비스스캇': 'Travis Scott',
  '트래비스 스캇': 'Travis Scott', '포스트말론': 'Post Malone', '포스트 말론': 'Post Malone', '칸예': 'Kanye West', '칸예 웨스트': 'Kanye West',
  '에미넴': 'Eminem', '시아': 'Sia', '아델': 'Adele', '샘스미스': 'Sam Smith', '샘 스미스': 'Sam Smith', '찰리푸스': 'Charlie Puth',
  '찰리 푸스': 'Charlie Puth', '라우브': 'Lauv', '숀멘데스': 'Shawn Mendes', '숀 멘데스': 'Shawn Mendes', '마룬5': 'Maroon 5', '마룬파이브': 'Maroon 5',
  '이매진드래곤스': 'Imagine Dragons', '원리퍼블릭': 'OneRepublic', '퀸': 'Queen', '비틀즈': 'The Beatles', '롤링스톤즈': 'The Rolling Stones',
  '너바나': 'Nirvana', '린킨파크': 'Linkin Park', '그린데이': 'Green Day', '뮤즈': 'Muse', '악틱몽키즈': 'Arctic Monkeys', '악틱 몽키즈': 'Arctic Monkeys',
  '스트록스': 'The Strokes', '더 스트록스': 'The Strokes', '테임임팔라': 'Tame Impala', '테임 임팔라': 'Tame Impala', '비치하우스': 'Beach House',
  '비치 하우스': 'Beach House', '슬로우다이브': 'Slowdive', '마이 블러디 발렌타인': 'My Bloody Valentine', '레디오헤드': 'Radiohead',
  '스미스': 'The Smiths', '더 스미스': 'The Smiths', '큐어': 'The Cure', '조이디비전': 'Joy Division', '뉴오더': 'New Order',
  '데이비드보위': 'David Bowie', '데이비드 보위': 'David Bowie', '마이클잭슨': 'Michael Jackson', '마이클 잭슨': 'Michael Jackson',
  '프린스': 'Prince', '스티비원더': 'Stevie Wonder', '스티비 원더': 'Stevie Wonder', '휘트니휴스턴': 'Whitney Houston', '머라이어캐리': 'Mariah Carey',
  '머라이어 캐리': 'Mariah Carey', '노라존스': 'Norah Jones', '빌리조엘': 'Billy Joel', '엘튼존': 'Elton John', '콜드 플레이': 'Coldplay',
  '레이베이': 'Laufey', '다니엘시저': 'Daniel Caesar', '다니엘 시저': 'Daniel Caesar', '시자': 'SZA',
  '에이치이알': 'H.E.R.', '칼리드': 'Khalid', '기브온': 'Giveon', '브렌트페이야즈': 'Brent Faiyaz', '스티브레이시': 'Steve Lacy', '스티브 레이시': 'Steve Lacy',
  '사브리나카펜터': 'Sabrina Carpenter', '채플 론': 'Chappell Roan', '채플론': 'Chappell Roan', '도자캣': 'Doja Cat', '도자 캣': 'Doja Cat',
  '니키 미나즈': 'Nicki Minaj', '카디비': 'Cardi B', '메건 더 스탤리언': 'Megan Thee Stallion', '배드버니': 'Bad Bunny', '배드 버니': 'Bad Bunny',
  '로살리아': 'ROSALÍA', '프레드어게인': 'Fred again..', '프레드 어게인': 'Fred again..', '스크릴렉스': 'Skrillex', '아비치': 'Avicii',
  '마시멜로': 'Marshmello', '체인스모커스': 'The Chainsmokers', '캘빈해리스': 'Calvin Harris', '캘빈 해리스': 'Calvin Harris', '데드마우스': 'deadmau5',
  '케미컬 브라더스': 'The Chemical Brothers', '케미컬브라더스': 'The Chemical Brothers', '저스티스': 'Justice', '카리부': 'Caribou', '존홉킨스': 'Jon Hopkins',
  '뷔욕': 'Björk', '비요크': 'Björk', '포티쉐드': 'Portishead', '매시브어택': 'Massive Attack', '매시브 어택': 'Massive Attack', '부리얼': 'Burial',
  '누자베스': 'Nujabes', '제이딜라': 'J Dilla', '마일스데이비스': 'Miles Davis', '마일스 데이비스': 'Miles Davis', '존콜트레인': 'John Coltrane',
  '빌에반스': 'Bill Evans', '쳇베이커': 'Chet Baker', '쳇 베이커': 'Chet Baker', '류이치사카모토': 'Ryuichi Sakamoto', '사카모토 류이치': 'Ryuichi Sakamoto',
  '요아소비': 'YOASOBI', '요네즈켄시': 'Kenshi Yonezu', '요네즈 켄시': 'Kenshi Yonezu', '우타다히카루': 'Hikaru Utada', '우타다 히카루': 'Hikaru Utada',
  '야마시타 타츠로': 'Tatsuro Yamashita', '타케우치 마리야': 'Mariya Takeuchi', '아도': 'Ado', '킹누': 'King Gnu', '히게단': 'Official HIGE DANdism',
  '아이묭': 'Aimyon', '후지이카제': 'Fujii Kaze', '후지이 카제': 'Fujii Kaze', '래드윔프스': 'RADWIMPS', '원오크락': 'ONE OK ROCK'
};
for (const [ko, name] of Object.entries(ARTIST_NAMES_KO)) if (!SEARCH_ALIASES[ko.trim()]) SEARCH_ALIASES[ko.trim()] = name;
/* v122: Korean artists the US/JP store lists under a romanized or English name are SHOWN by the
   name Korean listeners know ("Lee Tzsche" → 이상은). Display only: search, matching and the live
   map keep the store name (t.artistEn). Generic English words (Toy, Buzz, George…) are left out so a
   foreign artist with the same name is never relabelled. */
const ARTIST_DISPLAY_KO_KEYS = ['이하이','악동뮤지션','볼빨간사춘기','장범준','성시경','박효신','김광석','이소라','윤하','폴킴','정승환','케이윌',
  '임재범','이적','김동률','유재하','자우림','검정치마','새소년','실리카겔','쏜애플','카더가든','선우정아','김사월','이랑','가을방학',
  '브로콜리너마저','페퍼톤스','언니네 이발관','9와 숫자들','빈지노','다이나믹 듀오','헤이즈','청하','선미','화사','태양','콜드','우원재','기리보이',
  '오혁','이무진','김필','권진아','정은지','로이킴','에일리','백지영','이선희','조용필','서태지','서태지와 아이들','산울림','신중현','김현철',
  '임영웅','송가인','이찬원','장윤정','홍진영','나얼','브라운 아이드 소울','멜로망스','어반자카파','스탠딩에그','소란','옥상달빛',
  '안예은','최유리','너드커넥션','한로로','터치드'];
const ARTIST_DISPLAY_KO_EXTRA = {'Lee Tzsche': '이상은', 'Leetzsche': '이상은', 'Lee Sang Eun': '이상은', 'Byun Jin Sub': '변진섭', 'IU': '아이유',
  'Crush': '크러쉬', 'LEE CHANHYUK': '이찬혁', 'Lee Chan Hyuk': '이찬혁', 'SUMIN': '수민', 'HYUKOH': '혁오', 'Shin In Ryu': '신인류',
  'Yoon Jong Shin': '윤종신', 'Lee Moon Sae': '이문세', 'Kim Gun Mo': '김건모', 'Kim Kwang Jin': '김광진', 'Yoon Sang': '윤상',
  'Lee Hi': '이하이', 'LEE HI': '이하이', 'Kim Feel': '김필', 'Sung Si-kyung': '성시경', 'Park Hyo-shin': '박효신'};
for (const [en, ko] of Object.entries(ARTIST_DISPLAY_KO_EXTRA)) if (!SEARCH_ALIASES[ko]) SEARCH_ALIASES[ko] = en;


/* Representative artists for genres that had no editorial examples (used to list each genre's music). */
/* Store labels → the catalogue genre they describe (so the genre page shows the right story and music). */
Object.assign(GENRE_NAME_ALIASES, {
  'Rap': 'Hip Hop', 'Hip-Hop': 'Hip Hop', 'Punk': 'Punk Rock', 'Psychedelic': 'Psychedelic Rock', 'Surf': 'Surf Rock',
  'Goth Rock': 'Gothic Rock', 'Prog-Rock/Art Rock': 'Progressive Rock', "Jungle/Drum'n'bass": 'Drum and Bass', 'IDM/Experimental': 'IDM',
  'Old School Rap': 'Old School Hip Hop', 'West Coast Rap': 'West Coast Hip Hop', 'East Coast Rap': 'East Coast Hip Hop',
  'Dirty South': 'Southern Hip Hop', 'Video Game': 'Video Game Music', 'Original Score': 'Film Score', 'Film Soundtrack': 'Film Score',
  'Korean Trot': 'Trot', 'K-Indie': 'Korean Indie', 
  'Underground Rap': 'Underground Hip Hop', 'Alternative Rap': 'Alternative Hip Hop', 'Worldwide': 'World', 'TV Soundtrack': 'Soundtrack',
  'Neo-Soul': 'Neo Soul'
});
/* Store-only genres that have no place in the families above. */
GENRE_FAMILIES['팝·세계'] += '|Korean Ballad|Korean Indie|Korean R&B|Korean Rock|Trot|Korean Folk|Latin|Urbano latino|Pop Latino|Regional Mexicano|Anime|Soundtrack|Brazilian|Salsa y Tropical|French Pop|German Pop|Adult Contemporary|Easy Listening|Christian|Children\'s Music|Christmas|World';
GENRE_FAMILIES['록·인디'] += '|Alternative|Indie|Rockabilly|College Rock';
GENRE_FAMILIES['전자·댄스'] += '|Dance|Chill|Lounge';
GENRE_FAMILIES['재즈·포크·클래식'] += '|Piano|Instrumental|Vocal|Meditation|Healing|Lullabies|Musicals';
GENRE_FAMILIES['힙합·알앤비'] += '|Gangsta Rap|Hardcore Rap';

/* Apple returns genre names in the storefront's language when a song is only found in a JP/HK/TW/CN
   store (e.g. 韓國流行樂 = K-Pop). Translate them to the standard English store names. */
const STORE_GENRE_LOCALIZED = {
  // Traditional / Simplified Chinese (HK, TW, CN)
  '韓國流行樂': 'K-Pop', '韩国流行乐': 'K-Pop', '韓國流行音樂': 'K-Pop', '韩国流行音乐': 'K-Pop', '韓流': 'K-Pop', '韩流': 'K-Pop',
  '流行樂': 'Pop', '流行乐': 'Pop', '流行音樂': 'Pop', '流行音乐': 'Pop', '流行': 'Pop',
  '華語流行樂': 'Mandopop', '华语流行乐': 'Mandopop', '國語流行樂': 'Mandopop', '国语流行乐': 'Mandopop', '華語流行': 'Mandopop', '华语流行': 'Mandopop',
  '粵語流行樂': 'Cantopop', '粤语流行乐': 'Cantopop', '粵語流行': 'Cantopop', '粤语流行': 'Cantopop', '港台流行樂': 'Cantopop/HK-Pop',
  '日本流行樂': 'J-Pop', '日本流行乐': 'J-Pop', '日本流行音樂': 'J-Pop', '日本流行音乐': 'J-Pop',
  '嘻哈/饒舌': 'Hip-Hop/Rap', '嘻哈/说唱': 'Hip-Hop/Rap', '嘻哈/說唱': 'Hip-Hop/Rap', '嘻哈': 'Hip-Hop', '饒舌': 'Rap', '说唱': 'Rap', '說唱': 'Rap',
  '節奏藍調/靈魂樂': 'R&B/Soul', '节奏布鲁斯/灵魂乐': 'R&B/Soul', '節奏藍調': 'R&B', '节奏布鲁斯': 'R&B', '靈魂樂': 'Soul', '灵魂乐': 'Soul', 'R&B/靈魂樂': 'R&B/Soul', 'R&B/灵魂乐': 'R&B/Soul', '騷靈樂': 'Soul', '骚灵乐': 'Soul', '騷靈': 'Soul', 'R&B/騷靈樂': 'R&B/Soul', 'R&B/骚灵乐': 'R&B/Soul', '電子流行': 'Electropop', '電子樂': 'Electronic',
  '另類音樂': 'Alternative', '另类音乐': 'Alternative', '另類': 'Alternative', '另类': 'Alternative',
  '搖滾': 'Rock', '摇滚': 'Rock', '搖滾樂': 'Rock', '摇滚乐': 'Rock', '硬式搖滾': 'Hard Rock', '重金屬': 'Heavy Metal', '重金属': 'Heavy Metal', '金屬': 'Metal', '金属': 'Metal', '龐克': 'Punk', '朋克': 'Punk',
  '電子音樂': 'Electronic', '电子音乐': 'Electronic', '電子': 'Electronic', '电子': 'Electronic', '舞曲': 'Dance', '舞曲音樂': 'Dance', '浩室': 'House', '高科技舞曲': 'Techno',
  '原聲帶': 'Soundtrack', '原声带': 'Soundtrack', '原聲大碟': 'Soundtrack', '电影原声': 'Soundtrack', '影視原聲': 'Soundtrack', '動畫': 'Anime', '动画': 'Anime', '動漫': 'Anime', '动漫': 'Anime',
  '爵士樂': 'Jazz', '爵士乐': 'Jazz', '爵士': 'Jazz', '藍調': 'Blues', '蓝调': 'Blues', '古典樂': 'Classical', '古典乐': 'Classical', '古典音樂': 'Classical', '古典音乐': 'Classical', '古典': 'Classical',
  '鄉村音樂': 'Country', '乡村音乐': 'Country', '鄉村': 'Country', '乡村': 'Country', '民謠': 'Folk', '民谣': 'Folk', '創作歌手': 'Singer/Songwriter', '创作歌手': 'Singer/Songwriter',
  '世界音樂': 'World', '世界音乐': 'World', '拉丁音樂': 'Latin', '拉丁音乐': 'Latin', '拉丁': 'Latin', '雷鬼': 'Reggae', '福音音樂': 'Gospel', '福音音乐': 'Gospel', '基督教音樂': 'Christian', '基督教音乐': 'Christian',
  '兒童音樂': "Children's Music", '儿童音乐': "Children's Music", '聖誕音樂': 'Christmas', '圣诞音乐': 'Christmas', '節日': 'Holiday', '节日': 'Holiday',
  '新世紀': 'New Age', '新世纪': 'New Age', '輕音樂': 'Easy Listening', '轻音乐': 'Easy Listening', '器樂': 'Instrumental', '器乐': 'Instrumental', '獨立流行': 'Indie Pop', '独立流行': 'Indie Pop', '獨立音樂': 'Indie', '独立音乐': 'Indie',
  '有聲書': 'Spoken Word', '有声书': 'Spoken Word', '喜劇': 'Comedy', '喜剧': 'Comedy', '音樂劇': 'Musicals', '音乐剧': 'Musicals', 
  // Japanese (JP)
  'ポップ': 'Pop', 'ロック': 'Rock', 'ヒップホップ/ラップ': 'Hip-Hop/Rap', 'ヒップホップ': 'Hip-Hop', 'ラップ': 'Rap', 'R&B/ソウル': 'R&B/Soul', 'ソウル': 'Soul',
  'オルタナティブ': 'Alternative', 'オルタナティヴ': 'Alternative', 'エレクトロニック': 'Electronic', 'エレクトロニカ': 'Electronica', 'ダンス': 'Dance', 'ハウス': 'House', 'テクノ': 'Techno',
  'サウンドトラック': 'Soundtrack', 'アニメ': 'Anime', 'ジャズ': 'Jazz', 'ブルース': 'Blues', 'クラシック': 'Classical', 'カントリー': 'Country', 'フォーク': 'Folk',
  'シンガーソングライター': 'Singer/Songwriter', 'ワールド': 'World', 'ラテン': 'Latin', 'レゲエ': 'Reggae', 'ゴスペル': 'Gospel', 'クリスマス': 'Christmas', 'ホリデー': 'Holiday',
  '歌謡曲': 'Kayokyoku', '演歌': 'Enka', 'ニューエイジ': 'New Age', 'イージーリスニング': 'Easy Listening', 'インストゥルメンタル': 'Instrumental', 'メタル': 'Metal', 'ハードロック': 'Hard Rock', 'パンク': 'Punk',
  'キッズ': "Children's Music", '童謡': "Children's Music", 'インディー': 'Indie', 'インディーズ': 'Indie', 'ヴォーカル': 'Vocal', 'ボーカル': 'Vocal', 'ミュージカル': 'Musicals', 'お笑い': 'Comedy',
  // Korean storefront wording
  '가요': 'K-Pop', '케이팝': 'K-Pop', 'K팝': 'K-Pop', '팝': 'Pop', '록': 'Rock', '락': 'Rock', '힙합/랩': 'Hip-Hop/Rap', '힙합': 'Hip-Hop', '랩': 'Rap', 'R&B/소울': 'R&B/Soul', '알앤비': 'R&B', '소울': 'Soul',
  '얼터너티브': 'Alternative', '일렉트로닉': 'Electronic', '댄스': 'Dance', '하우스': 'House', '테크노': 'Techno', '사운드트랙': 'Soundtrack', 'OST': 'Soundtrack', '애니메이션': 'Anime', '애니': 'Anime',
  '재즈': 'Jazz', '블루스': 'Blues', '클래식': 'Classical', '컨트리': 'Country', '포크': 'Folk', '싱어송라이터': 'Singer/Songwriter', '월드': 'World', '라틴': 'Latin', '레게': 'Reggae', '가스펠': 'Gospel',
  '일렉트로니카': 'Electronica', '한국 록': 'Korean Rock', '한국 락': 'Korean Rock', '한국 인디': 'Korean Indie', '한국 힙합': 'Korean Hip-Hop', '한국 발라드': 'Korean Ballad', '한국 포크': 'Korean Folk',
  '한국 R&B': 'Korean R&B', '한국 포크팝': 'Korean Folk-Pop', '한국 트로트': 'Trot', '영화 음악': 'Soundtrack', '영화음악': 'Soundtrack', '보컬': 'Vocal', '이지 리스닝': 'Easy Listening', '인스트루멘탈': 'Instrumental',
  '크리스마스': 'Christmas', '뉴에이지': 'New Age', '인디': 'Indie', '인디 음악': 'Indie', '메탈': 'Metal', '펑크': 'Punk', '발라드': 'Korean Ballad', '트로트': 'Trot', '동요': "Children's Music", '뮤지컬': 'Musicals',
};
const STORE_GENRE_LOCALIZED_INDEX = new Map(Object.entries(STORE_GENRE_LOCALIZED).map(([k, v]) => [k.replace(/\s+/g, '').toLowerCase(), v]));
/* Store genre name → standard name. A name in an unknown script (that normalises to nothing) is dropped. */
function storeGenreName(name) {
  // Genre names are kept in one spelling only: English (or Korean when no English name exists).
  const raw = String(name || '').trim().replace(/[\uff0f\u2215]/g, '/').replace(/\s*\/\s*/g, '/');
  if (!raw) return '';
  const look = p => STORE_GENRE_LOCALIZED_INDEX.get(p.replace(/\s+/g, '').toLowerCase());
  const tidy = v => typeof canonicalGenreName === 'function' ? (canonicalGenreName(v) || v) : v;
  const foreign = v => /[\u3040-\u30ff\u3400-\u9fff\uf900-\ufaff]/.test(v);
  let out = look(raw);
  // "韓國流行樂/xxx" style compounds: translate each part.
  if (!out && /[\/·]/.test(raw)) {
    const parts = raw.split(/[\/·]/).map(p => look(p) || p.trim());
    if (parts.every(p => normalize(p))) out = parts.join('/');
  }
  out = out || raw;
  if (foreign(out) || !normalize(out)) return '';
  if (/^edm$/i.test(out)) out = 'EDM';
  return tidy(out);
}
