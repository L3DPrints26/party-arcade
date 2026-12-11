/* Trivia Night: multiple-choice general knowledge, 8 categories, 3 difficulty tiers. 1 to 8 players.
   Online: everyone answers at once, faster is worth more, streaks add points. One device: the phone is passed
   around, each player answers in private. One player is solo practice.

   Network: the host picks the questions and mixes the answers. A device only ever gets the current question
   with its four answers; the right answer and other players' picks stay hidden until the reveal. */
(function(){
  'use strict';
  const A = Arcade;
  if (A.kit && A.kit.paper) A.kit.paper.add('trivia-night');

  const CATS = ['Science', 'Nature', 'Geography', 'History', 'Sports and Games', 'Arts and Books', 'Food and Body', 'Tech and Numbers'];
  const CAT_KEYS = ['Science', 'Nature', 'Geography', 'History', 'Sports', 'Arts', 'Food', 'Tech'];
  const TIERS = ['Easy', 'Medium', 'Hard'];
  const CAT_COLOR = ['#3b6ea8', '#4d8a5c', '#d67d2c', '#8a5a36', '#c4503e', '#76589e', '#e3b23c', '#2f8c88'];
  const REVEAL_MS = 4200, MAX_STREAK_BONUS = 4;

  // Every line: question|right answer|wrong|wrong|wrong. Written for this game.
  const RAW = `
#Science 1
What do plants take in from the air to make food?|Carbon dioxide|Oxygen|Nitrogen|Helium
What is water made of?|Hydrogen and oxygen|Hydrogen and carbon|Oxygen and nitrogen|Carbon and calcium
Which force pulls objects toward the ground?|Gravity|Friction|Magnetism|Static
What is the center of an atom called?|Nucleus|Shell|Orbit|Cell wall
Which planet do we live on?|Earth|Mars|Venus|Saturn
What is frozen water called?|Ice|Steam|Vapor|Dew
How many states of matter are commonly taught (solid, liquid, gas)?|Three|Two|Five|Seven
What do we call a scientist who studies rocks?|Geologist|Biologist|Chemist|Botanist
Which gas do humans need to breathe in to live?|Oxygen|Helium|Neon|Argon
What does a thermometer measure?|Temperature|Weight|Speed|Sound
What is the closest star to Earth?|The Sun|The Moon|Mars|Polaris
What type of energy comes from the Sun?|Solar energy|Nuclear energy|Wind energy|Tidal energy
Which of these is a magnetic metal?|Iron|Gold|Aluminum|Copper
What do we call water falling from clouds?|Precipitation|Evaporation|Condensation|Erosion
What is the hardest natural material on Earth?|Diamond|Gold|Iron|Quartz
Which organ pumps blood through the body?|Heart|Lungs|Stomach|Liver
What is the chemical symbol for water?|H2O|CO2|O2|NaCl
Sound travels in what kind of motion?|Waves|Beams|Streams|Sparks
Which is the largest planet in our solar system?|Jupiter|Saturn|Earth|Neptune
Which part of a plant takes in water from the soil?|Roots|Leaves|Petals|Stem tips
What is the process of a liquid turning into a gas called?|Evaporation|Melting|Freezing|Erosion
What color do you get by mixing blue and yellow paint?|Green|Orange|Purple|Brown
Which is the only planet known to have life?|Earth|Mars|Venus|Mercury
What do bees collect from flowers to make honey?|Nectar|Sap|Pollen water|Dew
A rainbow is made of how many main colors?|Seven|Five|Nine|Three
What force slows down a sliding object?|Friction|Gravity|Magnetism|Inertia
What do we call the path a planet takes around the Sun?|Orbit|Rotation|Eclipse|Tide
Which sense organ is used to taste?|Tongue|Nose|Ear|Eye
#Science 2
What is the chemical symbol for gold?|Au|Ag|Gd|Go
How many bones are in the adult human body?|206|106|306|412
What is the boiling point of water at sea level in Celsius?|100 degrees|90 degrees|212 degrees|50 degrees
Which gas makes up most of Earth's atmosphere?|Nitrogen|Oxygen|Carbon dioxide|Hydrogen
What is the unit of electrical resistance?|Ohm|Volt|Watt|Amp
Which scientist developed the theory of general relativity?|Albert Einstein|Isaac Newton|Galileo Galilei|Niels Bohr
What is the powerhouse of the cell?|Mitochondria|Nucleus|Ribosome|Membrane
What is the pH of pure water?|7|0|10|14
Which blood cells carry oxygen?|Red blood cells|White blood cells|Platelets|Plasma cells
What is the chemical symbol for sodium?|Na|S|So|Sd
How many chromosomes do humans normally have in each body cell?|46|23|48|44
What type of rock is formed from cooled lava?|Igneous|Sedimentary|Metamorphic|Fossil
What is the speed of light closest to?|300,000 kilometers per second|30,000 kilometers per second|3,000 kilometers per second|3 million kilometers per second
Which vitamin does sunlight help your skin make?|Vitamin D|Vitamin C|Vitamin A|Vitamin B12
What is the lightest element?|Hydrogen|Helium|Lithium|Oxygen
What do we call animals that eat only plants?|Herbivores|Carnivores|Omnivores|Insectivores
What is the name of the layer of gas that protects Earth from much of the Sun's ultraviolet rays?|Ozone layer|Ionosphere|Troposphere|Crust
Which type of mirror is curved inward like a spoon bowl?|Concave|Convex|Flat|Prismatic
What are the three main types of rock?|Igneous, sedimentary, metamorphic|Solid, liquid, gas|Hard, soft, medium|Mineral, ore, crystal
What is the chemical symbol for iron?|Fe|Ir|In|I
What is the study of weather called?|Meteorology|Geology|Astronomy|Ecology
What is the main gas in the air that plants release during photosynthesis?|Oxygen|Methane|Nitrogen|Helium
Which planet has the most noticeable rings?|Saturn|Mars|Mercury|Venus
What is a group of atoms bonded together called?|A molecule|A proton|A galaxy|A neutron
What is the term for how fast something moves in a certain direction?|Velocity|Mass|Density|Volume
#Science 3
What is the chemical symbol for potassium?|K|P|Po|Pt
What is the atomic number of carbon?|6|12|8|4
Which scientist is known for the laws of motion and universal gravitation?|Isaac Newton|Marie Curie|Charles Darwin|Nikola Tesla
What particle in an atom has a negative charge?|Electron|Proton|Neutron|Nucleus
What is the most abundant element in the universe?|Hydrogen|Oxygen|Carbon|Helium
What is the SI unit of force?|Newton|Joule|Pascal|Watt
Which organelle in plant cells carries out photosynthesis?|Chloroplast|Mitochondrion|Vacuole|Ribosome
What is the chemical formula for table salt?|NaCl|KCl|CaCO3|NaOH
What do we call a substance that speeds up a chemical reaction without being used up?|Catalyst|Solvent|Reactant|Isotope
What is the process by which cells divide to produce two identical cells?|Mitosis|Meiosis|Osmosis|Diffusion
Which element has the chemical symbol Pb?|Lead|Phosphorus|Platinum|Palladium
What is the name for a change from solid straight to gas without becoming liquid?|Sublimation|Condensation|Deposition|Fusion
Which scientist discovered radioactivity and won two Nobel Prizes in different sciences?|Marie Curie|Rosalind Franklin|Lise Meitner|Ada Lovelace
What does DNA stand for?|Deoxyribonucleic acid|Dioxynitrogen acid|Dynamic nucleic acid|Double nitrogen atom
Which law states that for every action there is an equal and opposite reaction?|Newton's third law|Newton's first law|Ohm's law|Boyle's law
What is the unit of frequency?|Hertz|Decibel|Tesla|Kelvin
What is the lowest possible temperature called?|Absolute zero|Freezing point|Dew point|Triple point
Which gas is most responsible for the smell of rotten eggs?|Hydrogen sulfide|Methane|Ammonia|Carbon monoxide
What is the SI unit of electric current?|Ampere|Volt|Coulomb|Ohm
What kind of bond shares electrons between atoms?|Covalent bond|Ionic bond|Hydrogen bond|Metallic bond
Which part of the eye controls how much light enters?|Iris|Retina|Cornea|Lens
What is the chemical symbol for tungsten?|W|T|Tu|Tn
Which type of wave is visible light?|Electromagnetic wave|Sound wave|Seismic wave|Water wave
What is the term for the number of protons in an atom's nucleus?|Atomic number|Mass number|Valence|Isotope number
What is the main metal in the alloy steel?|Iron|Copper|Tin|Zinc
Which blood type is known as the universal red cell donor?|O negative|AB positive|A positive|B negative

#Nature 1
What is the largest animal on Earth?|Blue whale|African elephant|Giraffe|Great white shark
Which bird cannot fly and lives in Antarctica?|Penguin|Eagle|Parrot|Owl
What do caterpillars turn into?|Butterflies or moths|Beetles|Ants|Dragonflies
How many legs does a spider have?|Eight|Six|Ten|Four
What is a baby kangaroo called?|Joey|Cub|Pup|Kit
Which animal is known for its black and white stripes?|Zebra|Lion|Horse|Hippo
What do cows eat?|Grass|Meat|Fish|Insects
Which mammal can fly?|Bat|Squirrel|Penguin|Ostrich
What is the tallest land animal?|Giraffe|Elephant|Camel|Moose
Which animal is called the king of the jungle?|Lion|Tiger|Bear|Gorilla
What do pandas mostly eat?|Bamboo|Fish|Berries|Honey
What is a group of fish called?|School|Pack|Herd|Flock
Which animal makes honey?|Bee|Ant|Wasp|Beetle
What kind of animal is a dolphin?|Mammal|Fish|Reptile|Amphibian
What part of a plant makes seeds?|Flower|Root|Stem|Bark
What do we call animals that live in the ocean and have gills and scales?|Fish|Mammals|Birds|Reptiles
Which animal has a long trunk?|Elephant|Giraffe|Rhino|Hippo
How many wings does a butterfly have?|Four|Two|Six|Eight
Which season do many trees lose their leaves?|Fall|Spring|Summer|Winter
What is a baby dog called?|Puppy|Kitten|Cub|Calf
Which animal hops and says ribbit?|Frog|Lizard|Snake|Turtle
What do bees live in?|A hive|A den|A burrow|A nest in the ground only
Which is the fastest land animal?|Cheetah|Lion|Horse|Gazelle
What color are most leaves?|Green|Blue|Purple|Gray
Which animal carries its home on its back?|Snail|Rabbit|Mouse|Frog
What do we call a baby cat?|Kitten|Pup|Cub|Calf
What do hens lay?|Eggs|Seeds|Pods|Nuts
#Nature 2
Which animal is the largest living cat?|Tiger|Lion|Jaguar|Leopard
How many hearts does an octopus have?|Three|One|Two|Eight
What is the largest bird in the world?|Ostrich|Eagle|Emu|Albatross
What is a group of lions called?|Pride|Pack|Herd|Colony
Which animal is the only mammal that lays eggs?|Platypus|Bat|Dolphin|Kangaroo
What gas do trees take in during photosynthesis?|Carbon dioxide|Oxygen|Helium|Neon
Which insect produces silk used to make fabric?|Silkworm|Bee|Ant|Beetle
What is the process called when animals sleep through the winter?|Hibernation|Migration|Camouflage|Metamorphosis
How many hours a day does a koala typically sleep?|About 18 to 22|About 8|About 4|About 12 and a half
What is the largest species of penguin?|Emperor penguin|King penguin|Adelie penguin|Gentoo penguin
Which animal has the longest neck?|Giraffe|Ostrich|Swan|Camel
What do we call an animal that eats both plants and animals?|Omnivore|Herbivore|Carnivore|Decomposer
What is the fastest bird in a dive?|Peregrine falcon|Golden eagle|Hummingbird|Ostrich
How many legs does an insect have?|Six|Four|Eight|Ten
Which sea creature has eight arms and can squirt ink?|Octopus|Jellyfish|Starfish|Crab
What is the name for a baby swan?|Cygnet|Gosling|Duckling|Chick
Which of these is NOT a fish?|Jellyfish|Salmon|Tuna|Seahorse
Which tree produces acorns?|Oak|Maple|Pine|Birch
What kind of animal is a komodo dragon?|Lizard|Snake|Crocodile|Turtle
What do we call a plant that lives for only one year?|Annual|Perennial|Biennial|Evergreen
What is the main food of a koala?|Eucalyptus leaves|Bamboo|Grass|Seaweed
Which animal's milk is used to make most cheese in stores?|Cow|Sheep|Camel|Horse
Which of these animals is a marsupial?|Wombat|Hedgehog|Squirrel|Otter
Which bird is known for hooting at night?|Owl|Robin|Crow|Duck
Which animal can change its skin color to blend in?|Chameleon|Frog|Gecko|Iguana
#Nature 3
How many chambers does a mammal heart have?|Four|Two|Three|Five
What is the largest living reptile?|Saltwater crocodile|Komodo dragon|Green anaconda|Leatherback turtle
What is the term for animals active mainly at night?|Nocturnal|Diurnal|Crepuscular|Dormant
Frogs, toads and salamanders belong to which animal group?|Amphibians|Reptiles|Mammals|Fish
What do we call a partnership between a fungus and an alga that often grows on rocks?|Lichen|Moss|Fern|Mold
Pine and fir trees, which grow cones, are called what?|Conifers|Palms|Cacti|Mangroves
Which animal is a monotreme along with the platypus?|Echidna|Opossum|Armadillo|Anteater
What do we call the young of a frog?|Tadpole|Larva grub|Fry|Nymph
What is the scientific term for animals without a backbone?|Invertebrates|Vertebrates|Mammals|Amphibians
Which part of a flower produces pollen?|Stamen|Pistil|Sepal|Petal
What is the largest type of deer?|Moose|Elk|Reindeer|Red deer
What is the name for the hard outer skeleton of an insect?|Exoskeleton|Endoskeleton|Cartilage|Plasma
Which gas do animals breathe out that plants use?|Carbon dioxide|Oxygen|Nitrogen|Methane
What is the name of the process where seeds start to grow?|Germination|Pollination|Fermentation|Respiration
Which large cat is known for living and hunting mostly in groups called prides?|Lion|Tiger|Leopard|Cheetah
How many species of rhinoceros exist today?|Five|Two|Three|Eight
What do you call a baby whale?|Calf|Cub|Pup|Kit
What is a group of wolves called?|Pack|Pride|Herd|Flock
What is the name for plants that make their own food using sunlight?|Producers|Consumers|Decomposers|Predators
Which insect is known for building mounds and living in colonies with a queen, and eats wood?|Termite|Cricket|Flea|Mosquito
What is a group of crows called?|Murder|Pride|Herd|Pack

#Geography 1
What is the largest ocean on Earth?|Pacific Ocean|Atlantic Ocean|Indian Ocean|Arctic Ocean
Which continent is the biggest by area?|Asia|Africa|North America|Europe
What is the capital of the United States?|Washington, D.C.|New York City|Los Angeles|Chicago
Which country is shaped like a boot?|Italy|Spain|Greece|Portugal
Which continent is the coldest?|Antarctica|Asia|Europe|North America
How many continents are there?|Seven|Five|Six|Eight
What is the capital of France?|Paris|Lyon|Marseille|Nice
Which country has the maple leaf on its flag?|Canada|Australia|Ireland|New Zealand
What is the name of the tallest mountain above sea level?|Mount Everest|K2|Mount Kilimanjaro|Mount Denali
Which desert is the largest hot desert in the world?|Sahara|Gobi|Kalahari|Mojave
What is the capital of Japan?|Tokyo|Kyoto|Osaka|Seoul
Which ocean is between North America and Europe?|Atlantic Ocean|Pacific Ocean|Indian Ocean|Arctic Ocean
In which country would you find the pyramids of Giza?|Egypt|Mexico|Peru|Greece
What is the capital of England?|London|Manchester|Liverpool|Cambridge
Which U.S. state is the largest by area?|Alaska|Texas|California|Montana
Which country is both a country and a continent?|Australia|Greenland|Iceland|Antarctica
What is the capital of Italy?|Rome|Milan|Venice|Naples
What is the name of the line around the middle of Earth?|Equator|Prime Meridian|Tropic of Cancer|Arctic Circle
Which U.S. state is made up only of islands?|Hawaii|Alaska|Florida|Maine
What language is mainly spoken in Brazil?|Portuguese|Spanish|English|French
Which country is home to the kangaroo?|Australia|South Africa|India|Brazil
What is the capital of Canada?|Ottawa|Toronto|Vancouver|Montreal
Which river flows through Egypt?|Nile|Amazon|Danube|Ganges
Which direction does the sun rise in?|East|West|North|South
Which ocean is the Hawaiian Islands in?|Pacific Ocean|Atlantic Ocean|Indian Ocean|Arctic Ocean
What is the capital of Russia?|Moscow|Saint Petersburg|Kyiv|Minsk
#Geography 2
What is the capital of Australia?|Canberra|Sydney|Melbourne|Perth
What is the smallest continent by land area?|Australia|Europe|Antarctica|South America
Which European Union country has the largest population?|Germany|France|Italy|Spain
What is the capital of Brazil?|Brasilia|Rio de Janeiro|Sao Paulo|Salvador
Which mountain range separates Europe from Asia in Russia?|Ural Mountains|Alps|Andes|Rocky Mountains
Which U.S. state has the most people?|California|Texas|Florida|New York
What is the capital of Spain?|Madrid|Barcelona|Seville|Valencia
Which country is the Taj Mahal in?|India|Pakistan|Bangladesh|Nepal
Which is the largest island in the world (not counting Australia)?|Greenland|Borneo|Madagascar|New Guinea
What is the capital of Egypt?|Cairo|Alexandria|Giza|Luxor
Which sea lies between Europe and Africa?|Mediterranean Sea|Red Sea|Black Sea|Baltic Sea
What is the capital of Mexico?|Mexico City|Guadalajara|Cancun|Monterrey
Which river runs through London?|Thames|Seine|Rhine|Tiber
What is the largest country in the world by area?|Russia|Canada|China|United States
In which country is Mount Fuji?|Japan|China|South Korea|Thailand
Which African country has the largest population?|Nigeria|Egypt|South Africa|Kenya
What is the capital of Germany?|Berlin|Munich|Frankfurt|Hamburg
What is the smallest country in the world by area?|Vatican City|Monaco|San Marino|Liechtenstein
Which great lake is the largest by area in North America?|Lake Superior|Lake Michigan|Lake Erie|Lake Ontario
What is the capital of South Korea?|Seoul|Busan|Incheon|Daegu
Which country is the Amazon rainforest mostly in?|Brazil|Peru|Colombia|Venezuela
Which strait separates Alaska from Russia?|Bering Strait|Strait of Gibraltar|Hudson Strait|Magellan Strait
What is the capital of Argentina?|Buenos Aires|Santiago|Lima|Montevideo
Which ocean is the smallest?|Arctic Ocean|Indian Ocean|Southern Ocean|Atlantic Ocean
#Geography 3
What is the capital of Turkey?|Ankara|Istanbul|Izmir|Antalya
What is the highest mountain in Africa?|Mount Kilimanjaro|Mount Kenya|Mount Cameroon|Mount Stanley
Which country has the longest coastline in the world?|Canada|Russia|Australia|Indonesia
What is the capital of New Zealand?|Wellington|Auckland|Christchurch|Queenstown
Which is the deepest known point in Earth's oceans?|Challenger Deep|Puerto Rico Trench|Java Trench|Tonga Trench
What is the capital of Kenya?|Nairobi|Mombasa|Kampala|Addis Ababa
Which two countries share the longest international land border?|Canada and the United States|Russia and China|India and Pakistan|Brazil and Argentina
Which river flows through Baghdad?|Tigris|Euphrates|Jordan|Nile
What is the capital of Peru?|Lima|Cusco|Bogota|Quito
Which U.S. river carved the Grand Canyon?|Colorado River|Columbia River|Rio Grande|Snake River
What is the capital of Thailand?|Bangkok|Phuket|Chiang Mai|Hanoi
What is the largest lake by volume in Africa?|Lake Tanganyika|Lake Victoria|Lake Malawi|Lake Chad
Which country has Reykjavik as its capital?|Iceland|Norway|Finland|Ireland
Which mountain range includes Mount Everest?|Himalayas|Andes|Alps|Appalachians
What is the capital of Vietnam?|Hanoi|Ho Chi Minh City|Da Nang|Hue
Which is the driest inhabited continent?|Australia|Africa|Asia|South America
What is the capital of Nigeria?|Abuja|Lagos|Kano|Ibadan
What country was formerly known as Persia?|Iran|Iraq|Syria|Afghanistan
Which U.S. state has the longest coastline?|Alaska|Florida|California|Hawaii
Which sea is the saltiest and lowest on land, bordering Israel and Jordan?|Dead Sea|Red Sea|Caspian Sea|Aral Sea
What is the capital of Poland?|Warsaw|Krakow|Gdansk|Wroclaw
Which waterfall lies on the border of Zambia and Zimbabwe?|Victoria Falls|Niagara Falls|Angel Falls|Iguazu Falls
Which country contains the city of Marrakech?|Morocco|Tunisia|Algeria|Egypt
What is the capital of Sweden?|Stockholm|Gothenburg|Malmo|Uppsala
Which continent has the most countries?|Africa|Asia|Europe|South America
Which desert covers much of northern Chile?|Atacama|Gobi|Namib|Patagonia

#History 1
Who was the first president of the United States?|George Washington|Abraham Lincoln|Thomas Jefferson|John Adams
In what year did the United States declare independence?|1776|1492|1812|1865
Which ancient people built the pyramids of Giza?|Egyptians|Romans|Greeks|Vikings
Who sailed across the Atlantic in 1492 and reached the Americas?|Christopher Columbus|Marco Polo|Ferdinand Magellan|Captain Cook
Which president is on the U.S. penny?|Abraham Lincoln|George Washington|Thomas Jefferson|Theodore Roosevelt
What was the name of the ship that carried the Pilgrims to America in 1620?|Mayflower|Santa Maria|Titanic|Endeavour
Which ancient city was destroyed by a volcano in 79 AD and buried in ash?|Pompeii|Athens|Carthage|Troy
Who was the first person to walk on the Moon?|Neil Armstrong|Buzz Aldrin|Yuri Gagarin|John Glenn
Which wall did China build to guard against invaders?|The Great Wall|Hadrian's Wall|The Berlin Wall|The Wailing Wall
What did Alexander Graham Bell invent?|The telephone|The light bulb|The radio|The airplane
Which two brothers made the first successful powered airplane flight?|The Wright brothers|The Marx brothers|The Grimm brothers|The Mario brothers
Who was the leader who freed the slaves in the U.S. with the Emancipation Proclamation?|Abraham Lincoln|George Washington|Ulysses Grant|Andrew Jackson
In which country did the Olympic Games begin?|Greece|Italy|France|England
Which ship famously sank in 1912 after hitting an iceberg?|Titanic|Lusitania|Mayflower|Bismarck
Which people sailed in longships and came from Scandinavia?|Vikings|Romans|Aztecs|Spartans
Who was the queen of Egypt known for her beauty and ruling with Mark Antony?|Cleopatra|Nefertiti|Hatshepsut|Isis
Which war was fought between the North and South in the United States?|The Civil War|The Revolutionary War|The Cold War|The War of 1812
What was the name of the first artificial satellite launched in 1957?|Sputnik|Explorer|Apollo|Voyager
Which structure in Paris was finished in 1889 for the World's Fair?|Eiffel Tower|Arc de Triomphe|Louvre|Notre-Dame
Who was the first female prime minister of the United Kingdom?|Margaret Thatcher|Theresa May|Queen Victoria|Indira Gandhi
Which inventor is famous for the light bulb and phonograph?|Thomas Edison|Nikola Tesla|Henry Ford|Samuel Morse
Ancient Egyptians wrote on a paper-like material made from reeds. What was it called?|Papyrus|Parchment|Vellum|Cotton cloth
What is shown above the pyramid on the back of the U.S. one dollar bill?|An eye|A star|A dragon|A tree
Which country gave the Statue of Liberty to the United States?|France|England|Spain|Italy
Which animal is on the national emblem of the United States, the bald what?|Eagle|Hawk|Owl|Falcon
What do we call a person who studies the past?|Historian|Biologist|Chemist|Economist
#History 2
In what year did World War II end?|1945|1939|1918|1950
Who wrote the Declaration of Independence's first draft?|Thomas Jefferson|Benjamin Franklin|George Washington|John Hancock
Which empire was ruled by Julius Caesar?|Roman Empire|Greek Empire|Persian Empire|Ottoman Empire
Which civilization built Machu Picchu?|Inca|Aztec|Maya|Olmec
In which year did the Berlin Wall fall?|1989|1961|1975|2001
Who was the British queen who ruled for most of the 1800s, from 1837 to 1901?|Queen Victoria|Queen Elizabeth I|Queen Anne|Queen Mary
What was the name of the first successful English colony in North America founded in 1607?|Jamestown|Plymouth|Roanoke|Boston
Which explorer led the first voyage to sail around the world, finished after his death?|Ferdinand Magellan|Vasco da Gama|Christopher Columbus|James Cook
Who was the president during the American Civil War?|Abraham Lincoln|Andrew Jackson|James Madison|Theodore Roosevelt
The Renaissance began in which country?|Italy|France|England|Germany
Who painted the Mona Lisa?|Leonardo da Vinci|Michelangelo|Raphael|Vincent van Gogh
What was the ancient Greek city known for its warriors?|Sparta|Athens|Corinth|Delphi
Which document, signed in 1215, limited the power of the English king?|Magna Carta|Bill of Rights|Domesday Book|Mayflower Compact
In which year did Apollo 11 land on the Moon?|1969|1959|1972|1981
Who led India's peaceful movement for independence from Britain?|Mahatma Gandhi|Jawaharlal Nehru|Subhas Bose|Ravi Shankar
Which Chinese dynasty built much of the Great Wall that tourists visit today?|Ming|Han|Tang|Qing
What event began in 1914 and ended in 1918?|World War I|World War II|The Civil War|The Cold War
Which ancient wonder stood in Egypt near Alexandria and guided ships?|Lighthouse of Alexandria|Hanging Gardens|Colossus|Temple of Artemis
Who was the first European to reach India by sea around Africa in 1498?|Vasco da Gama|Marco Polo|Magellan|Columbus
What was the name of the Native American woman who helped Lewis and Clark?|Sacagawea|Pocahontas|Squanto|Sitting Bull
Which president led the U.S. during most of World War II?|Franklin D. Roosevelt|Harry Truman|Dwight Eisenhower|Herbert Hoover
What were Egyptian kings called?|Pharaohs|Caesars|Sultans|Emperors
Which U.S. president is on Mount Rushmore along with Washington, Jefferson, and Lincoln?|Theodore Roosevelt|Ulysses Grant|John Adams|Franklin Roosevelt
Which ship did Captain James Cook command on his first voyage to the Pacific?|HMS Endeavour|HMS Beagle|Mayflower|Golden Hind
#History 3
Who was the first emperor of unified China?|Qin Shi Huang|Kublai Khan|Sun Yat-sen|Emperor Wu of Han
In which year did the French Revolution begin?|1789|1776|1804|1815
Which battle in 1066 led to the Norman conquest of England?|Battle of Hastings|Battle of Agincourt|Battle of Waterloo|Battle of Bosworth
Who was defeated at the Battle of Waterloo in 1815?|Napoleon Bonaparte|Julius Caesar|Louis XIV|Otto von Bismarck
Which treaty ended World War I with Germany?|Treaty of Versailles|Treaty of Paris|Treaty of Ghent|Treaty of Tordesillas
Which ancient civilization wrote in cuneiform on clay tablets?|Sumerians|Egyptians|Minoans|Phoenicians
Who was the first U.S. president to live in the White House?|John Adams|George Washington|Thomas Jefferson|James Madison
Which empire did Genghis Khan found?|Mongol Empire|Ottoman Empire|Persian Empire|Mughal Empire
Which Roman emperor made Christianity legal and moved the capital to Byzantium?|Constantine|Nero|Augustus|Trajan
What was the name of the plague that killed millions in Europe in the 1300s?|The Black Death|The Great Fire|The Spanish flu|Smallpox pandemic
Who was the king of France known as the Sun King?|Louis XIV|Louis XVI|Charlemagne|Napoleon III
In which year did the Titanic sink?|1912|1905|1920|1898
Who discovered that the Earth orbits the Sun, publishing his theory in 1543?|Nicolaus Copernicus|Galileo Galilei|Johannes Kepler|Isaac Newton
Which Greek philosopher taught Alexander the Great?|Aristotle|Socrates|Plato|Pythagoras
Martin Luther King Jr. led a movement using which approach?|Nonviolent protest|Armed rebellion|Isolationism|Appeasement
Who was the first woman to fly solo across the Atlantic Ocean?|Amelia Earhart|Bessie Coleman|Harriet Quimby|Jacqueline Cochran
Which country did the Aztec Empire exist in?|Mexico|Peru|Brazil|Cuba
Which ancient Greek event inspired the modern marathon?|Battle of Marathon|Siege of Troy|Battle of Thermopylae|Peloponnesian War
Who was the first Chancellor of unified Germany in 1871?|Otto von Bismarck|Adolf Hitler|Konrad Adenauer|Kaiser Wilhelm II
Which printing invention, around 1440, helped spread books across Europe?|Gutenberg's printing press|Steam engine|Telegraph|Typewriter
What was the capital of the Byzantine Empire?|Constantinople|Rome|Athens|Alexandria
In which decade did the Great Depression begin?|1920s|1900s|1940s|1950s
What was the name of the ship on which Charles Darwin sailed to the Galapagos?|HMS Beagle|HMS Victory|Endeavour|Mayflower
Which U.S. purchase in 1803 roughly doubled the size of the country?|Louisiana Purchase|Alaska Purchase|Gadsden Purchase|Texas Annexation
Who was the leader of the Soviet Union during most of World War II?|Joseph Stalin|Vladimir Lenin|Nikita Khrushchev|Leon Trotsky

#Sports 1
How many players from one team are on the field in a standard soccer match?|Eleven|Nine|Ten|Twelve
In which sport do you score a touchdown?|American football|Soccer|Baseball|Tennis
How many points is a free throw worth in basketball?|One|Two|Three|Four
Which sport uses a shuttlecock?|Badminton|Tennis|Squash|Table tennis
What is the name of the area where a baseball pitcher stands?|The mound|The dugout|The bullpen|The diamond
How many bases are there on a baseball field, counting home plate?|Four|Three|Five|Six
Which sport is played at Wimbledon?|Tennis|Golf|Cricket|Rugby
What do you call it when a golfer hits one under par on a hole?|Birdie|Eagle|Bogey|Albatross
How many rings are on the Olympic flag?|Five|Four|Six|Seven
In which sport do you try to knock down pins with a heavy ball?|Bowling|Curling|Croquet|Billiards
What is a perfect score in a game of ten-pin bowling?|300|200|250|400
Which country hosts the Tour de France bike race?|France|Italy|Spain|Belgium
What is the term for a score of zero in tennis?|Love|Nil|Zero|Duck
How many players are on the court for one basketball team?|Five|Six|Seven|Four
Which sport do you do on a sheet of ice with stones and brooms?|Curling|Hockey|Bandy|Luge
What color is the middle of an archery target?|Gold|Red|Blue|Black
In which sport would you perform a slam dunk?|Basketball|Volleyball|Handball|Netball
Which sport has a hole in one?|Golf|Bowling|Darts|Croquet
In soccer, which player can use their hands inside the penalty area?|The goalkeeper|The striker|The defender|The midfielder
What is the name of the ice hockey disk?|Puck|Ball|Shuttle|Stone
How many innings are in a standard professional baseball game?|Nine|Seven|Eleven|Five
How many players are on a volleyball team on the court?|Six|Five|Seven|Eight
Which sport do you play with a racket and a small yellow ball on a clay or grass court?|Tennis|Golf|Hockey|Lacrosse
What do you call a hit in baseball that goes over the outfield fence?|Home run|Bunt|Foul ball|Strike
Which sport do you play on a court with a net and use your hands to hit a ball, with six players per side?|Volleyball|Tennis|Badminton|Squash
#Sports 2
Which country has won the most FIFA men's World Cups?|Brazil|Germany|Italy|Argentina
In which city were the first modern Olympic Games held in 1896?|Athens|Paris|London|Rome
How long is a marathon in miles, roughly?|26.2|20|31|13.1
In tennis, what is the term for winning a point after deuce?|Advantage|Match point|Let|Ace
Which sport is known as the beautiful game?|Soccer|Basketball|Baseball|Cricket
How many holes are played in a full round of golf?|18|9|12|24
What is the name of the highest rank belt in many martial arts, usually worn black?|Black belt|Red belt|White belt|Gold belt
In which sport do teams compete for the Stanley Cup?|Ice hockey|Basketball|Baseball|Football
How many points is a touchdown worth in American football (before extra points)?|Six|Seven|Three|Five
Which sport features a pommel horse and balance beam?|Gymnastics|Wrestling|Equestrian|Diving
In basketball, how many points is a shot from beyond the three point line worth?|Three|Two|Four|Five
What is the diameter of a basketball hoop?|18 inches|12 inches|24 inches|30 inches
Which sport uses the terms scrum and try?|Rugby|Cricket|Baseball|Handball
How many Grand Slam tennis tournaments are there each year?|Four|Three|Five|Six
What is the top prize in the Tour de France called as a jersey color?|Yellow jersey|Red jersey|Green jersey|Blue jersey
How many players are on an ice hockey team on the ice at once, including the goalie?|Six|Five|Seven|Eight
What is the name of the Olympic event that combines running, jumping, and throwing across ten events for men?|Decathlon|Pentathlon|Triathlon|Heptathlon
How many minutes is a standard professional basketball game's regulation (NBA)?|48|40|60|36
In which sport do you use a cue?|Billiards|Archery|Fencing|Golf
Which sport does Serena Williams play?|Tennis|Golf|Basketball|Gymnastics
In baseball, how many strikes make a strikeout?|Three|Two|Four|Five
What does a referee hold up in soccer to caution a player?|A yellow card|A red flag|A blue card|A green card
Which sport's major event is the Super Bowl?|American football|Baseball|Basketball|Hockey
In what sport might you perform a kickflip?|Skateboarding|Surfing|Snowboarding|Cycling
In which sport do you hear the call "checkmate"?|Chess|Checkers|Backgammon|Dominoes
Which sport has the positions called setter and libero?|Volleyball|Basketball|Soccer|Hockey
#Sports 3
Which country hosted the 2016 Summer Olympics?|Brazil|China|United Kingdom|Greece
How many Olympic gold medals did Michael Phelps win in total?|23|18|28|15
How long is an Olympic swimming pool?|50 meters|25 meters|100 meters|75 meters
What is the name of the golf score of two under par on a hole?|Eagle|Birdie|Albatross|Par
In which year were the first modern Winter Olympics held?|1924|1896|1952|1936
How many players are on a cricket team on the field for each side?|Eleven|Nine|Twelve|Ten
Sumo wrestling comes from which country?|Japan|China|Korea|Mongolia
What is the highest score possible with a single dart on a standard board?|60|50|100|180
Which sport uses the terms love, deuce, and ace?|Tennis|Golf|Cricket|Rugby
What do athletes in Olympic fencing use as weapons: foil, epee, and what?|Sabre|Rapier|Lance|Dagger
Which country won the first FIFA World Cup in 1930?|Uruguay|Brazil|Argentina|Italy
How many players are on a standard American football team on the field for one side?|Eleven|Ten|Twelve|Nine
What is the name for a score of three under par on a hole?|Albatross|Eagle|Condor|Birdie
How long is one lap of a standard outdoor running track?|400 meters|200 meters|800 meters|500 meters
The Indianapolis 500 is a car race held in which U.S. state?|Indiana|Florida|Ohio|Texas
Which sport do you perform a layup in?|Basketball|Tennis|Volleyball|Baseball
In rugby union, how many points is a try worth?|Five|Three|Six|Seven
What shape is a rugby ball?|Oval|Round|Square|Cylindrical
Which sport is the Ryder Cup in?|Golf|Tennis|Cricket|Rowing
Who is the Olympic sprinter who set the 100 meter world record of 9.58 seconds?|Usain Bolt|Carl Lewis|Justin Gatlin|Yohan Blake
In chess, what is the only piece that can jump over others?|Knight|Bishop|Rook|Queen
How many squares are on a chessboard?|64|32|81|100
What is the name of the move in chess where the king and rook swap positions?|Castling|Fork|Pin|Promotion

#Arts 1
Which color do you get by mixing red and white?|Pink|Orange|Purple|Brown
Who wrote the Harry Potter books?|J.K. Rowling|Roald Dahl|C.S. Lewis|Dr. Seuss
How many strings does a standard guitar have?|Six|Four|Five|Eight
What is the name of the wooden doll that grows a longer nose when it lies?|Pinocchio|Peter Pan|Geppetto|Gulliver
Which instrument has black and white keys?|Piano|Violin|Flute|Trumpet
Which set shows the three primary colors of paint?|Red, yellow, blue|Red, green, blue|Orange, green, purple|Black, white, gray
Who wrote Green Eggs and Ham?|Dr. Seuss|Eric Carle|Maurice Sendak|Shel Silverstein
In the story, who lives in a house made of straw, sticks, or bricks?|The three little pigs|The three bears|The seven dwarfs|The three musketeers
What do we call an artist who draws funny pictures for newspapers and shows?|Cartoonist|Sculptor|Architect|Potter
Which string instrument is the smallest in an orchestra's string section?|Violin|Cello|Viola|Double bass
Who painted the famous artwork Starry Night?|Vincent van Gogh|Claude Monet|Pablo Picasso|Salvador Dali
In the story of Cinderella, what does she lose at the ball?|A glass slipper|A crown|A necklace|A ring
Which animal is Winnie the Pooh's best friend, a small pink animal?|Piglet|Tigger|Eeyore|Rabbit
What is the name of the toy cowboy in Toy Story?|Woody|Buzz|Rex|Slinky
The musical notes are named with letters from A to G. How many letters is that?|Seven|Five|Eight|Twelve
Which book features a girl named Dorothy and a place called Oz?|The Wonderful Wizard of Oz|Alice in Wonderland|Peter Pan|Matilda
The Beatles came from which English city?|Liverpool|London|Manchester|Birmingham
Who is the author of Charlie and the Chocolate Factory?|Roald Dahl|Dr. Seuss|Beverly Cleary|Judy Blume
What is the name of Peter Pan's fairy friend?|Tinker Bell|Wendy|Cinderella|Ariel
Which musical instrument is a large wind instrument with a slide?|Trombone|Clarinet|Saxophone|Oboe
Which Disney film features a lion cub named Simba?|The Lion King|Aladdin|Frozen|Moana
What is the name of the famous boy wizard's school?|Hogwarts|Narnia Academy|Rivendell|Xavier's School
What do you call a drawing of a person's face?|Portrait|Landscape|Still life|Mural
Which character says "To infinity and beyond"?|Buzz Lightyear|Woody|Mr. Incredible|Shrek
How many colors are in a standard rainbow?|Seven|Five|Six|Nine
#Arts 2
Who wrote Romeo and Juliet?|William Shakespeare|Charles Dickens|Mark Twain|Jane Austen
Who composed the Fifth Symphony known for its four-note opening?|Ludwig van Beethoven|Wolfgang Mozart|Johann Bach|Franz Schubert
Which artist painted Guernica?|Pablo Picasso|Salvador Dali|Henri Matisse|Joan Miro
Which museum in Paris holds the Mona Lisa?|The Louvre|The Prado|The Met|The Tate
Who wrote the novel Little Women?|Louisa May Alcott|Jane Austen|Emily Bronte|Harper Lee
What is the name of the large lion in The Chronicles of Narnia?|Aslan|Simba|Mufasa|Leo
Who wrote the Hobbit?|J.R.R. Tolkien|C.S. Lewis|J.K. Rowling|Philip Pullman
Which instrument family does the clarinet belong to?|Woodwind|Brass|Percussion|String
Who wrote The Adventures of Tom Sawyer?|Mark Twain|Charles Dickens|Jack London|Herman Melville
What is the term for a very high singing voice for women?|Soprano|Tenor|Bass|Baritone
Who painted the ceiling of the Sistine Chapel?|Michelangelo|Leonardo da Vinci|Raphael|Donatello
What is the name of the gray wizard in The Lord of the Rings?|Gandalf|Dumbledore|Merlin|Radagast
In which fairy tale does a girl in a red cape meet a wolf?|Little Red Riding Hood|Goldilocks|Hansel and Gretel|Snow White
Who wrote Alice's Adventures in Wonderland?|Lewis Carroll|Roald Dahl|J.M. Barrie|A.A. Milne
In music, what does the word forte mean?|Loud|Soft|Fast|Slow
How many musicians play in a quartet?|Four|Three|Five|Six
Which Dutch painter made The Night Watch?|Rembrandt|Vermeer|Van Gogh|Rubens
Which author wrote Charlotte's Web?|E.B. White|Beverly Cleary|Judy Blume|Louis Sachar
Which ancient Greek storyteller is credited with the Iliad and the Odyssey?|Homer|Sophocles|Aesop|Plato
Who is the author of The Lion, the Witch and the Wardrobe?|C.S. Lewis|J.R.R. Tolkien|Roald Dahl|Lewis Carroll
In which Disney film does a street kid find a magic lamp with a genie?|Aladdin|Moana|Mulan|Tangled
Who wrote the play Hamlet?|William Shakespeare|Christopher Marlowe|Oscar Wilde|Arthur Miller
What do we call a story that explains nature through gods and heroes from ancient cultures?|Myth|Biography|Diary|Review
What is a haiku?|A short poem with 17 syllables in three lines|A long story poem|A rhyming song|A play for two actors
#Arts 3
Who wrote Pride and Prejudice?|Jane Austen|Emily Bronte|Charlotte Bronte|Mary Shelley
Which composer wrote The Four Seasons?|Antonio Vivaldi|Johann Sebastian Bach|George Handel|Franz Liszt
Who wrote 1984, a novel about a totalitarian future?|George Orwell|Aldous Huxley|Ray Bradbury|H.G. Wells
Which painter created The Persistence of Memory with melting clocks?|Salvador Dali|Rene Magritte|Pablo Picasso|Claude Monet
Which novel begins with the line Call me Ishmael?|Moby-Dick|Treasure Island|Robinson Crusoe|Great Expectations
Who painted Girl with a Pearl Earring?|Johannes Vermeer|Rembrandt|Vincent van Gogh|Edgar Degas
Who created the monster in Mary Shelley's novel Frankenstein?|Victor Frankenstein|Dr. Jekyll|Count Dracula|Dr. Moreau
Which playwright wrote A Midsummer Night's Dream?|William Shakespeare|George Bernard Shaw|Oscar Wilde|Tennessee Williams
Which Russian composer wrote the ballet The Nutcracker?|Pyotr Tchaikovsky|Sergei Rachmaninoff|Igor Stravinsky|Dmitri Shostakovich
Which artist is known for the water lilies series?|Claude Monet|Edouard Manet|Paul Cezanne|Georges Seurat
Which book series features the character Katniss Everdeen?|The Hunger Games|Divergent|Percy Jackson|Twilight
What is the name of the fictional detective who lived at 221B Baker Street?|Sherlock Holmes|Hercule Poirot|Nancy Drew|Philip Marlowe
Who wrote Treasure Island?|Robert Louis Stevenson|Mark Twain|Daniel Defoe|Jules Verne
In which Charles Dickens novel does a boy named Pip meet a stranger in a graveyard?|Great Expectations|Oliver Twist|David Copperfield|A Tale of Two Cities
Which ancient Greek playwright wrote Oedipus Rex?|Sophocles|Euripides|Aeschylus|Aristophanes
What does the Italian term allegro mean in music?|Fast and lively|Slow and sad|Very quiet|Gradually louder
Which Spanish painter is associated with Cubism along with Georges Braque?|Pablo Picasso|Francisco Goya|Diego Velazquez|Joan Miro
In Norse myths, which god carries a hammer called Mjolnir?|Thor|Odin|Loki|Freyr
Which composer was deaf in his later years yet kept writing music?|Ludwig van Beethoven|Wolfgang Mozart|Johann Bach|Franz Haydn
Who wrote Twenty Thousand Leagues Under the Sea?|Jules Verne|H.G. Wells|Mark Twain|Arthur Conan Doyle
Who wrote Don Quixote, often called the first modern novel?|Miguel de Cervantes|Dante Alighieri|Victor Hugo|Gabriel Garcia Marquez
How many lines are in a sonnet by Shakespeare?|14|12|16|10
Which animated studio created Toy Story, the first full-length computer-animated feature film?|Pixar|DreamWorks|Studio Ghibli|Blue Sky
Who painted The Scream?|Edvard Munch|Gustav Klimt|Egon Schiele|Paul Gauguin
Which author created the character Matilda, a girl with special powers?|Roald Dahl|Dr. Seuss|J.K. Rowling|Judy Blume

#Food 1
Which fruit is known for keeping the doctor away?|Apple|Banana|Orange|Grape
What is the main ingredient in guacamole?|Avocado|Tomato|Pea|Cucumber
Which organ do you use to see?|Eyes|Ears|Nose|Skin
How many teeth does a typical adult have, counting wisdom teeth?|32|28|20|36
What is a baby cow called?|Calf|Foal|Lamb|Piglet
Which food is made by bees?|Honey|Butter|Jam|Syrup
What color is a ripe banana?|Yellow|Green|Red|Blue
Which fruit has its seeds on the outside?|Strawberry|Apple|Orange|Peach
What do you call the hard white covering of your teeth?|Enamel|Gum|Plaque|Root
Which vegetable is orange and rabbits are said to love?|Carrot|Broccoli|Celery|Pea
Which body part do you use to hear?|Ears|Eyes|Nose|Tongue
Which herb is on a classic Margherita pizza?|Basil|Mint|Parsley|Sage
What drink comes from cows?|Milk|Juice|Tea|Soda
Which meal is eaten in the morning?|Breakfast|Lunch|Dinner|Supper
How many senses do humans traditionally have?|Five|Three|Four|Seven
What is the largest organ of the human body?|Skin|Liver|Brain|Heart
Which sweet food is made from cocoa beans?|Chocolate|Caramel|Marshmallow|Gummy
Which fruit is dried to make raisins?|Grapes|Plums|Cherries|Apricots
What is the main job of your lungs?|Take in oxygen|Digest food|Pump blood|Filter water
Which food do vegetarians not eat?|Meat|Rice|Beans|Cheese
What is the main ingredient of bread?|Flour|Sugar|Rice|Salt
Which part of the body do we use to smell?|Nose|Mouth|Ear|Eye
Which snack is made by heating corn kernels until they pop?|Popcorn|Pretzels|Chips|Crackers
Which fruit is red or green and is used in pie, often with cinnamon?|Apple|Lemon|Kiwi|Mango
#Food 2
How many chambers does the human heart have?|Four|Two|Three|Five
What mineral is important for strong bones and found in milk?|Calcium|Iron|Sodium|Zinc
Which vitamin is found in oranges?|Vitamin C|Vitamin D|Vitamin K|Vitamin B12
What is the main ingredient in hummus?|Chickpeas|Lentils|Black beans|Peanuts
What is the longest bone in the human body?|Femur|Tibia|Humerus|Spine
What kind of food is Italy famous for, that comes in shapes like penne and fusilli?|Pasta|Rice|Bread|Soup
Which part of the digestive system absorbs most nutrients?|Small intestine|Large intestine|Stomach|Esophagus
Which spice comes from the crocus flower and is very expensive?|Saffron|Paprika|Turmeric|Cumin
What is the name for the tube that carries food from the mouth to the stomach?|Esophagus|Trachea|Windpipe|Intestine
What is the Mexican dish of a folded tortilla filled with meat or beans called?|Taco|Pizza|Dumpling|Pancake
What is tofu made from?|Soybeans|Rice|Corn|Chickpeas
What do red blood cells carry?|Oxygen|Sugar|Vitamins|Calcium
Which nut is used to make marzipan?|Almond|Peanut|Walnut|Cashew
What is the name for the outer layer of the skin?|Epidermis|Dermis|Cortex|Membrane
What kind of cheese has holes and is often associated with Switzerland?|Swiss cheese|Cheddar|Mozzarella|Brie
Haggis is a traditional dish from which country?|Scotland|Spain|Hungary|Canada
Which condiment is made from tomatoes, vinegar, and sugar?|Ketchup|Mustard|Mayonnaise|Relish
What gas makes bread dough rise when yeast eats the sugar?|Carbon dioxide|Oxygen|Helium|Hydrogen
Which kind of tea is fully oxidized and dark in color?|Black tea|Green tea|White tea|Herbal tea
Which part of the body is made up of the cranium and the jaw?|The skull|The spine|The ribcage|The pelvis
What is the name of the liquid in your mouth that begins to break down food?|Saliva|Bile|Mucus|Plasma
What is the main job of white blood cells?|Fight germs|Carry oxygen|Clot blood|Make bone
Which grain is used to make oatmeal?|Oats|Rice|Barley|Rye
Which organs does the ribcage protect?|The heart and lungs|The stomach and liver|The kidneys only|The brain
What is the name of the sweet food made when bees store nectar?|Honey|Molasses|Maple syrup|Jam
Which vegetable do you cut that makes people cry because of a gas it releases?|Onion|Potato|Carrot|Lettuce
Which drink is made by pressing apples?|Apple cider or juice|Lemonade|Soda water|Cocoa
#Food 3
What is the main protein in wheat flour that gives dough its stretchiness?|Gluten|Casein|Keratin|Collagen
Which vitamin deficiency causes scurvy?|Vitamin C|Vitamin A|Vitamin D|Vitamin B12
What is the hardest substance in the human body?|Tooth enamel|Bone|Nail|Cartilage
Which country grows the most coffee in the world?|Brazil|Colombia|Vietnam|Ethiopia
Which organ produces insulin?|Pancreas|Liver|Kidney|Stomach
What is the name of the Japanese dish of vinegared rice with toppings, often raw fish?|Sushi|Ramen|Tempura|Tofu
What are the tiny air sacs in the lungs called?|Alveoli|Bronchi|Capillaries|Nodes
Which cheese is traditionally used on a Greek salad?|Feta|Cheddar|Gouda|Parmesan
Which French pastry is shaped like a crescent?|Croissant|Baguette|Eclair|Macaron
What is the name of the body's largest artery?|Aorta|Carotid|Femoral|Vena cava
What do we call the dark pigment in skin that protects it from the sun?|Melanin|Keratin|Collagen|Hemoglobin
Which grain is the main ingredient in traditional Italian risotto?|Rice|Barley|Wheat|Corn
Which part of the brain controls balance and coordination?|Cerebellum|Cerebrum|Brain stem|Hippocampus
Which vitamin helps blood to clot?|Vitamin K|Vitamin C|Vitamin E|Vitamin A
Which bean is the source of chocolate?|Cacao bean|Coffee bean|Vanilla bean|Soybean
What is the name for the muscle that separates the chest from the abdomen and helps you breathe?|Diaphragm|Pectoral|Abdominal|Trapezius
How many pairs of ribs does a typical human have?|12|10|8|14
Which bone is in the upper arm between the shoulder and the elbow?|Humerus|Radius|Ulna|Clavicle
Which cooking process uses dry heat in an oven to cook bread and cakes?|Baking|Boiling|Steaming|Poaching

What is the protein in red blood cells that carries oxygen called?|Hemoglobin|Keratin|Insulin|Collagen
How many kidneys does a typical person have?|Two|One|Three|Four
Which organ filters toxins from the blood and makes bile?|Liver|Spleen|Pancreas|Gallbladder
What type of food is quinoa?|A seed eaten as a grain|A kind of fish|A type of berry|A dairy product
In baking, what does baking soda help batter do?|Rise|Freeze|Harden|Turn green
What is the name for the tiny hairs in the nose and windpipe that sweep out dust?|Cilia|Follicles|Villi|Alveoli
Olive oil is pressed from which fruit?|Olives|Avocados|Coconuts|Almonds
What is the soft center of a bone called?|Bone marrow|Cartilage|Tendon|Ligament
Which body system includes the brain, spinal cord and nerves?|Nervous system|Digestive system|Circulatory system|Skeletal system
What do the tiny taste buds on your tongue help you do?|Taste food|Chew food|Swallow food|Smell food
#Tech 1
How many sides does a triangle have?|Three|Four|Five|Six
What is 7 times 8?|56|54|48|64
How many minutes are in an hour?|60|100|30|24
What do you call a shape with eight sides?|Octagon|Hexagon|Pentagon|Heptagon
Which device do you use to take photographs?|Camera|Microphone|Printer|Scanner
What is 100 divided by 4?|25|20|40|50
What do we call the main screen of a phone or computer where icons are shown?|Home screen|Back door|Keyboard|Router
Which keyboard key do you press to make a capital letter?|Shift|Tab|Alt|Escape
How many days are in a week?|Seven|Five|Six|Eight
What is the next number in the pattern 2, 4, 6, 8?|10|9|12|11
What do you call the shape of a ball?|Sphere|Cube|Cone|Pyramid
How many sides does a hexagon have?|Six|Five|Eight|Seven
What shape is a standard stop sign?|Octagon|Circle|Triangle|Square
What do we call 1,000 meters?|A kilometer|A centimeter|A millimeter|A mile
What is half of 50?|25|20|30|15
How many months are in a year?|Twelve|Ten|Eleven|Thirteen
Which tool do you use to measure length?|Ruler|Scale|Thermometer|Clock
What is 9 plus 6?|15|14|16|13
Which of these is a computer program for browsing websites?|Web browser|Spreadsheet|Calculator|Printer
What do we call a shape with four equal sides and four right angles?|Square|Rectangle|Triangle|Circle
What is the name of the small pointer you move on a computer screen with a mouse?|Cursor|Folder|Icon|Menu
How many seconds are in one minute?|60|100|30|120
Which number is a dozen?|12|10|6|24
Which of these is used to store files on a computer?|Hard drive|Speaker|Webcam|Monitor
What is 5 squared?|25|10|15|20
What is 20 minus 8?|12|14|10|13
What is 6 times 7?|42|36|48|49
#Tech 2
What does the abbreviation USB stand for?|Universal Serial Bus|United System Board|Unified Signal Box|Ultra Speed Byte
What is the value of pi rounded to two decimal places?|3.14|3.41|3.12|3.24
How many degrees are in a right angle?|90|45|180|60
What is the square root of 81?|9|8|7|11
What do the letters HTML stand for?|HyperText Markup Language|High Tech Machine Language|Home Tool Markup Language|Hyper Transfer Mail Link
Which number is the smallest prime number?|2|1|3|0
How many degrees are in a full circle?|360|180|270|100
Who is often called the father of the computer for designing the Analytical Engine?|Charles Babbage|Alan Turing|Bill Gates|Tim Berners-Lee
Which company created the iPhone?|Apple|Samsung|Google|Microsoft
How many bits are in a byte?|8|4|16|2
What is 15 percent of 200?|30|15|20|45
What does Wi-Fi allow devices to do?|Connect to the internet wirelessly|Charge faster|Print in color|Play music only
What is the perimeter of a square with sides of 5?|20|10|25|15
What is 12 times 12?|144|122|124|132
Which inventor is credited with creating the World Wide Web?|Tim Berners-Lee|Steve Jobs|Vint Cerf|Mark Zuckerberg
How many sides does a pentagon have?|Five|Six|Four|Seven
What is the Roman numeral for 50?|L|C|D|X
What is the sum of the angles in a triangle?|180 degrees|90 degrees|360 degrees|270 degrees
What does CPU stand for?|Central Processing Unit|Computer Personal Unit|Core Power Utility|Central Program Unit
What is 3 cubed?|27|9|18|6
Which language is used to style web pages, with the abbreviation CSS?|Cascading Style Sheets|Computer Style System|Colorful Screen Syntax|Code Style Standard
What is the name for a number divisible only by 1 and itself?|Prime number|Square number|Even number|Odd number
What is the next number in the sequence 1, 1, 2, 3, 5, 8?|13|11|12|10
Which two digits does the binary system use?|0 and 1|1 and 2|0 and 9|1 and 10
What tool is used to look at distant stars?|Telescope|Microscope|Periscope|Kaleidoscope
What is the area of a rectangle with length 6 and width 4?|24|20|10|48
#Tech 3
What is the Roman numeral for 1000?|M|D|C|L
What is the next prime number after 7?|11|9|13|10
Who is considered the first computer programmer, working with Charles Babbage?|Ada Lovelace|Grace Hopper|Alan Turing|Katherine Johnson
What is the binary number 101 in decimal?|5|3|6|7
What does the acronym GPS stand for?|Global Positioning System|General Path Signal|Ground Position Satellite|Global Planet Scanner
What is the hexadecimal digit that represents 15?|F|E|A|9
What is 2 to the power of 10?|1024|1000|512|2048
What do the letters AI stand for in technology?|Artificial intelligence|Automatic internet|Advanced input|Analog interface
What is the name of the famous British codebreaker who helped break the Enigma code in World War II?|Alan Turing|Charles Babbage|Tim Berners-Lee|Isaac Newton
Which shape has the most sides: hexagon, octagon, or heptagon?|Octagon|Hexagon|Heptagon|They are equal
What is the greatest common factor of 12 and 18?|6|3|2|9
What is the sum of the interior angles of a quadrilateral?|360 degrees|180 degrees|270 degrees|540 degrees
How many zeros are in one million?|Six|Five|Seven|Nine
What is the name of the longest side of a right triangle?|Hypotenuse|Base|Altitude|Median
Who received the first U.S. patent for the telephone in 1876?|Alexander Graham Bell|Thomas Edison|Nikola Tesla|Guglielmo Marconi
Which number is neither prime nor composite?|1|2|4|9
What is the approximate value of the golden ratio?|1.618|3.141|2.718|1.414
What is the next number in the pattern 3, 6, 12, 24?|48|36|30|27
Which invention by Johannes Gutenberg changed how books were made?|Movable-type printing press|Steam engine|Telegraph|Telescope
What is the term for a word or phrase you type into a search engine?|Query|Cookie|Firewall|Bandwidth
How many faces does a cube have?|Six|Four|Eight|Twelve
How many edges does a cube have?|Twelve|Eight|Six|Ten
Which mathematician is known for the theorem a squared plus b squared equals c squared?|Pythagoras|Euclid|Archimedes|Fibonacci
What is the cube root of 64?|4|8|6|16
What is 0.5 written as a fraction?|One half|One fifth|One quarter|Two thirds
What is the name for a 1 followed by 100 zeros?|A googol|A million|A billion|A trillion

`;

  const BANK = [];
  (function parse(){
    let cat = 0, tier = 0;
    RAW.split('\n').forEach(line => {
      line = line.trim();
      if (!line) return;
      if (line[0] === '#') { const m = line.slice(1).split(' '); cat = CAT_KEYS.indexOf(m[0]); tier = (+m[1] || 1) - 1; return; }
      const f = line.split('|');
      if (f.length === 5 && cat >= 0) BANK.push({ c: cat, d: tier, q: f[0], a: f.slice(1) });
    });
  })();
  const POOL = (cat, tier) => { const r = []; BANK.forEach((b, i) => { if ((cat < 0 || b.c === cat) && (tier < 0 || b.d === tier)) r.push(i); }); return r; };

  /* ---------- rules (run on the host) ---------- */
  const shuffle = a => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };

  // the deck: which tier each question comes from (0 easy, 1 medium, 2 hard)
  function plan(count, diff){
    const t = [];
    for (let i = 0; i < count; i++) {
      if (diff === 'ramp') t.push(i < count * .34 ? 0 : i < count * .72 ? 1 : 2);
      else if (diff === 'mixed') t.push(-1);
      else t.push(+diff);
    }
    return t;
  }
  function deck(count, cat, diff){
    const used = new Set(), out = [];
    plan(count, diff).forEach(t => {
      let pool = POOL(cat, t).filter(i => !used.has(i));
      if (!pool.length) pool = POOL(cat, -1).filter(i => !used.has(i));
      if (!pool.length) pool = POOL(-1, -1).filter(i => !used.has(i));
      const i = pool[Math.floor(Math.random() * pool.length)];
      used.add(i); out.push(i);
    });
    return out;
  }
  function setQuestion(s){
    const b = BANK[s.list[s.qi]], order = shuffle([0, 1, 2, 3]);
    s.q = { t: b.q, o: order.map(i => b.a[i]), c: order.indexOf(0), cat: b.c, d: b.d };
    s.phase = 'ask'; s.ans = s.ans.map(() => -1); s.pend = s.pend.map(() => 0); s.gain = s.gain.map(() => 0);
    s.ok = s.ok.map(() => false); s.seq++;
    s.who = s.local ? 0 : -1; s.turn = Math.max(0, s.who); s.ready = !s.local || s.n === 1;
    s.end = s.ready ? Date.now() + s.time * 1000 : 0;
  }
  function init(players, opts){
    opts = opts || {};
    const n = players.length, count = Math.max(5, Math.min(40, +opts.count || 10));
    const cat = opts.cat == null || opts.cat === 'all' ? -1 : +opts.cat;
    const s = { n, local: players.every(p => /^l\d$/.test(p.id)) || n === 1, qn: count, qi: 0, time: Math.max(5, Math.min(40, +opts.time || 15)), cat,
      diff: String(opts.diff == null ? 'ramp' : opts.diff), list: [], q: null, who: -1, ready: true, ans: Array(n).fill(-1), pend: Array(n).fill(0), gain: Array(n).fill(0), ok: Array(n).fill(false),
      turn: 0, scores: Array(n).fill(0), streak: Array(n).fill(0), top: Array(n).fill(0), right: Array(n).fill(0), hist: players.map(() => [0]), end: 0, phase: 'ask', seq: 0, bycat: CATS.map(() => [0, 0]) };
    s.speedB = opts.speed !== false; s.streakB = opts.streak !== false; s.penalty = !!opts.penalty;
    s.list = deck(count, cat, s.diff);
    setQuestion(s);
    return s;
  }
  function reveal(s){
    s.phase = 'reveal';
    for (let p = 0; p < s.n; p++) {
      const hit = s.ans[p] === s.q.c;
      s.ok[p] = hit;
      if (hit) { s.streak[p]++; s.right[p]++; s.top[p] = Math.max(s.top[p], s.streak[p]); }
      else s.streak[p] = 0;
      s.gain[p] = hit ? 100 + (s.speedB === false ? 0 : s.pend[p]) + (s.streakB === false ? 0 : 25 * Math.min(MAX_STREAK_BONUS, s.streak[p] - 1)) : s.penalty && s.ans[p] >= 0 ? -Math.min(50, s.scores[p]) : 0;
      s.scores[p] += s.gain[p];
      s.hist[p].push(s.scores[p]);
      if (s.n === 1) { s.bycat[s.q.cat][1]++; if (hit) s.bycat[s.q.cat][0]++; }
    }
    s.end = s.local ? 0 : Date.now() + REVEAL_MS;
    s.seq++;
  }
  // a player gives an answer (i >= 0) or runs out of time (i = -2)
  function lockIn(s, p, i){
    const left = Math.max(0, Math.min(1, (s.end - Date.now()) / (s.time * 1000)));
    s.ans[p] = i; s.pend[p] = i >= 0 ? Math.round(left * 5) * 10 : 0;
    s.seq++;
    if (s.local) {
      if (s.who + 1 < s.n) { s.who++; s.turn = s.who; s.ready = false; s.end = 0; } else reveal(s);
    } else if (s.ans.every(v => v !== -1)) reveal(s);
  }
  function action(s, p, a){
    if (!a || s.phase === 'over' || !(p >= 0 && p < s.n)) return null;
    const now = Date.now();
    if (a.k === 'ans') {
      if (s.phase !== 'ask' || !s.ready || !Number.isInteger(a.i) || a.i < 0 || a.i > 3) return null;
      if (s.local ? p !== s.who : s.ans[p] !== -1) return null;
      if (s.end && now > s.end + 800) return null;
      lockIn(s, s.local ? s.who : p, a.i);
      return s;
    }
    if (a.k === 'go') {
      if (!s.local || s.phase !== 'ask' || s.ready) return null;
      s.ready = true; s.end = now + s.time * 1000; s.seq++;
      return s;
    }
    if (a.k === 'time') {
      if (s.phase !== 'ask' || !s.ready || !s.end || now < s.end - 150) return null;
      if (s.local) lockIn(s, s.who, -2);
      else { for (let i = 0; i < s.n; i++) if (s.ans[i] === -1) { s.ans[i] = -2; s.pend[i] = 0; } reveal(s); }
      return s;
    }
    if (a.k === 'next') {
      if (s.phase !== 'reveal' || (!s.local && now < s.end - 200)) return null;
      s.qi++;
      if (s.qi >= s.qn) { s.phase = 'over'; s.end = 0; s.seq++; return s; }
      setQuestion(s);
      return s;
    }
    return null;
  }
  function redact(s, p){
    const o = { n: s.n, local: s.local, qn: s.qn, qi: s.qi, time: s.time, phase: s.phase, ready: s.ready, who: s.who, turn: s.turn, seq: s.seq, cat: s.cat, diff: s.diff,
      scores: s.scores, streak: s.streak, top: s.top, right: s.right, gain: s.gain, ok: s.ok, hist: s.hist, bycat: s.bycat };
    const open = s.phase !== 'ask';
    o.q = Object.assign({}, s.q, { c: open ? s.q.c : -1 });
    // other players' picks stay hidden until the reveal; a 9 only says "answered"
    o.ans = s.ans.map((v, i) => open || i === p ? v : v !== -1 ? 9 : -1);
    if (s.end) o.left = Math.max(0, s.end - Date.now());
    return o;
  }
  function result(s){
    if (s.phase !== 'over') return null;
    const top = Math.max(...s.scores), w = s.scores.map((v, i) => v === top ? i : -1).filter(i => i >= 0);
    if (s.n === 1) return { winner: null, draw: false, text: s.right[0] + ' of ' + s.qn + ' right', scores: s.scores.slice() };
    return { winner: w.length === 1 ? w[0] : null, draw: w.length > 1, text: w.length > 1 ? 'Tied at ' + top : 'Winning score ' + top, scores: s.scores.slice() };
  }

  /* ---------- view ---------- */
  A.css(`
.g-trivia-night [hidden]{display:none!important}
.g-trivia-night .kit-stage{flex-direction:column;align-items:stretch;justify-content:flex-start;gap:10px;padding:8px 14px 4px;overflow-y:auto}
.g-trivia-night .tn-card{width:100%;max-width:520px;margin:0 auto;display:flex;flex-direction:column;gap:12px;min-height:0}
.g-trivia-night .tn-meta{display:flex;justify-content:space-between;align-items:center;font-size:12px;color:var(--mute);letter-spacing:.04em;text-transform:uppercase}
.g-trivia-night .tn-meta b{display:flex;align-items:center;gap:7px;font-weight:700;color:var(--ink)}
.g-trivia-night .tn-meta i{width:10px;height:10px;border:1.5px solid var(--ink);display:inline-block}
.g-trivia-night .tn-clock{height:6px;border:1.5px solid var(--ink);background:var(--tile);position:relative;overflow:hidden}
.g-trivia-night .tn-clock span{position:absolute;inset:0;background:var(--ink);transform-origin:left}
.g-trivia-night .tn-card{position:relative}
.g-trivia-night .tn-clock.low span{background:var(--red)}
.g-trivia-night .tn-q{font:700 23px/1.25 Georgia,"Times New Roman",serif;min-height:88px;display:flex;align-items:center}
.g-trivia-night .tn-opts{display:grid;gap:9px}
.g-trivia-night .tn-opt{display:flex;align-items:center;gap:12px;min-height:54px;padding:8px 12px;border:1.5px solid var(--ink);border-radius:6px;background:var(--tile);color:var(--ink);font:600 16px/1.2 system-ui,sans-serif;text-align:left;cursor:pointer;transition:transform .08s,background .15s}
.g-trivia-night .tn-opt b{flex:none;width:28px;height:28px;display:grid;place-items:center;border:1.5px solid var(--ink);border-radius:50%;font:700 13px system-ui}
.g-trivia-night .tn-opt:active{transform:translateY(1px)}
.g-trivia-night .tn-opt:disabled{cursor:default}
.g-trivia-night .tn-opt.sel{background:#f0ecdf}
.g-trivia-night .tn-opt.right{background:var(--green);color:#fff}
.g-trivia-night .tn-opt.right b{border-color:#fff}
.g-trivia-night .tn-opt.wrong{background:var(--red);color:#fff;animation:tn-shake .3s}
.g-trivia-night .tn-p b{display:inline-block}
.g-trivia-night .tn-opt.wrong b{border-color:#fff}
.g-trivia-night .tn-opt.dim{opacity:.45}
@keyframes tn-shake{0%,100%{transform:translateX(0)}25%{transform:translateX(-5px)}75%{transform:translateX(5px)}}
.g-trivia-night .tn-line{min-height:22px;text-align:center;font-size:14px;color:var(--mute)}
.g-trivia-night .tn-line b{color:var(--ink)}
.g-trivia-night .tn-strip{display:flex;flex-wrap:wrap;justify-content:center;gap:6px}
.g-trivia-night .tn-p{display:flex;align-items:center;gap:7px;padding:4px 9px;border:1px solid var(--line);border-radius:6px;background:var(--tile);font-size:12px;white-space:nowrap;max-width:150px}
.g-trivia-night .tn-p span{overflow:hidden;text-overflow:ellipsis}
.g-trivia-night .tn-p b{font:700 13px Georgia,serif;font-variant-numeric:tabular-nums}
.g-trivia-night .tn-p em{font-style:normal;color:var(--green);font-weight:700}
.g-trivia-night .tn-p.me{border-color:var(--ink)}
.g-trivia-night .tn-p.done::before{content:"";width:8px;height:8px;background:var(--ink);border-radius:50%}
.g-trivia-night .tn-p.ok::before{content:"";width:8px;height:8px;background:var(--green);border-radius:50%}
.g-trivia-night .tn-p.no::before{content:"";width:8px;height:8px;background:var(--red);border-radius:50%}
.g-trivia-night .tn-pass{display:flex;flex-direction:column;align-items:center;justify-content:center;gap:12px;text-align:center;min-height:260px;border:1.5px dashed var(--ink);border-radius:6px;padding:20px}
.g-trivia-night .tn-pass h3{margin:0;font:700 26px Georgia,serif}
.g-trivia-night .tn-pass p{margin:0;color:var(--mute)}
.g-trivia-night .kit-btn.primary{min-width:150px}`);

  function mount(el, ctx){
    const K = A.kit, wrap = document.createElement('div');
    wrap.className = 'g-trivia-night'; wrap.style.cssText = 'position:absolute;inset:0'; el.append(wrap);
    const k = K.frame(wrap), an = K.anim(ctx, wrap);
    const mk = (tag, cls, text) => { const n = document.createElement(tag); if (cls) n.className = cls; if (text != null) n.textContent = text; return n; };
    const card = mk('div', 'tn-card'), meta = mk('div', 'tn-meta'), clock = mk('div', 'tn-clock'), bar = mk('span'), q = mk('div', 'tn-q'),
      opts = mk('div', 'tn-opts'), line = mk('div', 'tn-line'), strip = mk('div', 'tn-strip'), pass = mk('div', 'tn-pass');
    clock.append(bar); card.append(meta, clock, q, opts, line, strip, pass);
    k.stage.append(card);
    let s = null, deadline = 0, lastSec = -1, nextAt = 0, askedAt = 0, reported = false, seenSeq = -1, qKey = '', pScore = [], pStat = null, raf = 0;
    const solo = () => ctx.players.length === 1, local = () => !!s && s.local;
    const nameOf = p => ctx.players.length === 1 ? 'You' : p === ctx.me ? 'You' : ctx.name(p);
    const myIndex = () => local() ? s.who : ctx.me;
    const canAnswer = () => !!s && s.phase === 'ask' && s.ready && myIndex() >= 0 && s.ans[myIndex()] === -1;

    const optBtns = [0, 1, 2, 3].map(i => {
      const b = mk('button', 'tn-opt'); b.type = 'button';
      b.append(mk('b', '', 'ABCD'[i]), mk('span'));
      b.onclick = () => pick(i);
      opts.append(b); return b;
    });
    function pick(i){
      if (!canAnswer()) return;
      ctx.sfx('tap');
      ctx.send({ k: 'ans', i });
    }

    function paintOptions(){
      const open = s.phase !== 'ask', me = myIndex(), mine = !local() && ctx.me >= 0 ? s.ans[ctx.me] : -1;
      const hide = local() && !s.ready && s.phase === 'ask';
      q.hidden = opts.hidden = hide; pass.hidden = !hide; q.textContent = s.q.t;
      optBtns.forEach((b, i) => {
        b.lastChild.textContent = s.q.o[i];
        let cls = 'tn-opt';
        if (open) {
          if (i === s.q.c) cls += ' right';
          else if (!local() && mine === i) cls += ' wrong';
          else cls += ' dim';
        } else if (!local() && mine === i) cls += ' sel';
        b.className = cls;
        b.disabled = open || !canAnswer();
      });
    }
    function paintMeta(){
      meta.textContent = '';
      const cat = mk('b'); const sw = mk('i'); sw.style.background = CAT_COLOR[s.q.cat];
      cat.append(sw, document.createTextNode(CATS[s.q.cat]));
      meta.append(cat, mk('span', '', TIERS[s.q.d] + '  /  ' + (s.qi + 1) + ' of ' + s.qn));
    }
    function paintStrip(){
      strip.textContent = '';
      strip.hidden = solo();
      if (solo()) return;
      for (let p = 0; p < s.n; p++) {
        let cls = 'tn-p' + (p === ctx.me ? ' me' : '');
        const open = s.phase !== 'ask';
        if (open) cls += s.ok[p] ? ' ok' : ' no';
        else if (s.ans[p] !== -1 && !(local() && p === s.who)) cls += ' done';
        const c = mk('div', cls);
        const sb = mk('b', '', String(s.scores[p])); c.append(mk('span', '', nameOf(p)), sb);
        if (pScore[p] != null && pScore[p] !== s.scores[p]) { sb._kaV = pScore[p]; an.count(sb, s.scores[p], null, 380); } pScore[p] = s.scores[p];
        if (open && s.gain[p]) c.append(mk('em', '', (s.gain[p] > 0 ? '+' : '') + s.gain[p]));
        strip.append(c);
      }
    }
    function paintPass(){
      pass.textContent = '';
      if (!(local() && !s.ready && s.phase === 'ask')) return;
      pass.append(mk('h3', '', 'Pass to ' + ctx.name(s.who)), mk('p', '', 'Question ' + (s.qi + 1) + ' of ' + s.qn + '. Only ' + ctx.name(s.who) + ' looks at the next screen.'));
      const b = mk('button', 'kit-btn primary', 'I am ' + ctx.name(s.who)); b.type = 'button';
      b.onclick = () => { ctx.sfx('tap'); ctx.send({ k: 'go' }); };
      pass.append(b);
    }
    function paintLine(){
      line.textContent = '';
      const open = s.phase !== 'ask';
      if (!open) {
        if (local() && s.ready && !solo()) line.append(document.createTextNode(ctx.name(s.who) + ', pick your answer'));
        else if (!local() && ctx.me >= 0 && s.ans[ctx.me] !== -1) line.append(document.createTextNode('Locked in. Waiting for the others'));
        else if (solo() && s.streak[0] > 1) line.append(mk('b', '', 'Streak ' + s.streak[0]));
        return;
      }
      if (s.n === 1 || (!local() && ctx.me >= 0)) {
        const p = Math.max(0, ctx.me);
        if (s.ok[p]) { line.append(mk('b', '', 'Right, +' + s.gain[p]), document.createTextNode(s.streak[p] > 1 ? '   Streak ' + s.streak[p] : '')); }
        else line.append(document.createTextNode(s.ans[p] === -2 ? 'Time ran out' : 'Not this one'));
      } else {
        const got = s.ok.map((v, p) => v ? ctx.name(p) : '').filter(Boolean);
        line.append(document.createTextNode(got.length ? 'Right: ' + got.join(', ') : 'Nobody got it'));
      }
    }
    function paintButtons(){
      if (s.phase === 'over') return k.buttons([]);
      if (s.phase === 'reveal') {
        const last = s.qi + 1 >= s.qn;
        if (local()) return k.buttons([{ label: last ? 'Final scores' : 'Next question', primary: true, onClick: () => ctx.send({ k: 'next' }) }]);
        return k.buttons([{ label: last ? 'Final scores in a moment' : 'Next question coming up', disabled: true }]);
      }
      k.buttons([]);
    }
    function stats(){
      statsRaw();
      const b = k.root.querySelector('.kit-stat b'), v = solo() ? s.scores[0] : ctx.me >= 0 ? s.scores[ctx.me] : null;
      if (b && v != null && !(ctx.me < 0 && !solo())) { if (pStat != null && pStat !== v) { b._kaV = pStat; an.play(b, 'pop'); } an.count(b, v, null, 380); pStat = v; }
    }
    function statsRaw(){
      if (solo()) k.stats([['Score', s.scores[0]], ['Streak', s.streak[0]], ['Right', s.right[0] + '/' + (s.qi + (s.phase === 'ask' ? 0 : 1))]]);
      else if (ctx.me >= 0) k.stats([['Score', s.scores[ctx.me]], ['Streak', s.streak[ctx.me]], ['Question', (s.qi + 1) + '/' + s.qn]]);
      else k.stats([['Question', (s.qi + 1) + '/' + s.qn], [s.phase === 'ask' ? 'Answering' : 'Leader', ctx.name(s.phase === 'ask' ? s.who : s.scores.indexOf(Math.max(...s.scores)))]]);
    }

    function drawBar(now){
      if (!s) return;
      const live = s.phase === 'ask' && s.ready && deadline;
      const f = s.phase === 'ask' ? (live ? Math.min(1, Math.max(0, (deadline - now) / (s.time * 1000))) : 1) : s.phase === 'reveal' && deadline ? Math.min(1, Math.max(0, (deadline - now) / REVEAL_MS)) : 0;
      bar.style.transform = 'scaleX(' + f.toFixed(4) + ')';
    }
    const loop = now => { drawBar(now); raf = requestAnimationFrame(loop); };
    raf = requestAnimationFrame(loop);
    function tickClock(){
      if (!s) return;
      const now = performance.now(), live = s.phase === 'ask' && s.ready && deadline;
      const left = live ? Math.max(0, deadline - now) : s.phase === 'ask' ? s.time * 1000 : 0;
      const sec = Math.ceil(left / 1000);
      clock.classList.toggle('low', live && sec <= 3);
      if (live && sec <= 3 && sec > 0 && sec !== lastSec) ctx.sfx('tick');
      lastSec = sec;
      // whoever notices tells the host; the host's own device goes first
      if (nextAt && now >= nextAt + (ctx.me > 0 ? 900 + ctx.me * 200 : 0) && now - askedAt > 900) {
        askedAt = now; ctx.send({ k: s.phase === 'ask' ? 'time' : 'next' });
      }
    }

    ctx.onState(next => {
      const prev = s;
      s = next;
      const now = performance.now();
      const left = s.left != null ? s.left : s.end ? Math.max(0, s.end - Date.now()) : null;
      deadline = left != null ? now + left : 0;
      nextAt = left != null && (s.phase === 'ask' || (s.phase === 'reveal' && !s.local)) ? now + left + 60 : 0;
      const key = s.qi + ':' + s.q.t;
      const fresh = key !== qKey;
      qKey = key;
      if (fresh && prev && !an.rm && !q.hidden && s.phase === 'ask') {
        const g = mk('div'); g.style.cssText = 'position:absolute;left:0;right:0;top:' + q.offsetTop + 'px;display:flex;flex-direction:column;gap:12px;pointer-events:none';
        g.append(q.cloneNode(true), opts.cloneNode(true)); card.append(g); an.play(g, 'slideout', 200); setTimeout(() => g.remove(), 200);
      }
      paintMeta(); paintOptions(); paintStrip();
      if (fresh && s.phase === 'ask' && !local()) { an.play(q, 'slidein', 300); an.play(opts, 'slidein', 300); }
      else if (fresh && s.phase === 'ask' && s.ready) { an.play(q, 'slidein', 300); an.play(opts, 'slidein', 300); }
      if (prev && s.phase === 'reveal' && prev.phase === 'ask') { an.play(optBtns[s.q.c], 'pulse'); optBtns.forEach((b, i) => { if (b.classList.contains('wrong')) an.play(b, 'shake'); }); } paintPass(); paintLine(); paintButtons(); stats();
      if (prev && s.seq !== prev.seq) {
        if (s.phase === 'reveal' && prev.phase === 'ask') {
          const p = local() ? (solo() ? 0 : -1) : ctx.me;
          if (p >= 0) ctx.sfx(s.ok[p] ? 'good' : 'bad'); else ctx.sfx(s.ok.some(Boolean) ? 'good' : 'bad');
          if (s.ok.some(Boolean) && p >= 0 && s.ok[p] && s.streak[p] >= 3) setTimeout(() => ctx.sfx('pop'), 160);
        } else if (fresh && s.phase === 'ask') ctx.sfx('deal');
        else if (s.phase === 'ask' && !s.local) ctx.sfx('tap');
      }
      tickClock();
      if (s.phase === 'over' && !reported) finish();
    });

    function finish(){
      reported = true;
      const best = solo() ? Math.max(s.scores[0], ctx.save.get('best', 0)) : null;
      if (solo()) { ctx.save.set('best', best); ctx.save.set('streak', Math.max(s.top[0], ctx.save.get('streak', 0))); }
      ctx.sfx('win');
      const cats = s.bycat.map((v, i) => v[1] ? [CATS[i], v[0] + '/' + v[1]] : null).filter(Boolean);
      A.ui.report(wrap, {
        title: solo() ? s.right[0] + ' of ' + s.qn + ' right' : 'Final scores',
        sub: solo() ? s.scores[0] + ' points. Best ' + best + ', longest streak ' + s.top[0] : '',
        series: s.hist.map((d, p) => ({ name: nameOf(p), color: (ctx.players[p] && ctx.players[p].color) || '#1a1a1a', data: d })),
        xLabel: 'Question', yLabel: 'Score',
        stats: solo() ? cats : s.scores.map((v, p) => [nameOf(p) + ' (' + s.right[p] + ' right)', v])
      });
    }

    const unkey = K.keys((key, down) => {
      if (!down || !s) return;
      const i = '1234'.indexOf(key) >= 0 ? '1234'.indexOf(key) : 'abcd'.indexOf(key);
      if (i >= 0) pick(i);
      else if ((key === 'Enter' || key === ' ') && s.phase === 'reveal' && local()) ctx.send({ k: 'next' });
      else if ((key === 'Enter' || key === ' ') && local() && !s.ready && s.phase === 'ask') ctx.send({ k: 'go' });
    });
    const timer = setInterval(tickClock, 100);
    return { destroy(){ clearInterval(timer); cancelAnimationFrame(raf); unkey(); k.destroy(); wrap.remove(); } };
  }

  A.register({
    id: 'trivia-night', title: 'Trivia Night', tagline: 'Quick questions, streaks and speed', cat: 'party', kind: 'turn', look: 'paper',
    players: { min: 1, max: 8 }, modes: ['local', 'party'],
    how: 'Everyone sees the same multiple-choice question. Right answers score 100 plus a bonus for speed and one for every answer in a row. One player makes it practice; on one device the phone is passed to each player in turn.',
    colors: ['#e3b23c', '#7a5a10'],
    options: [
      ...(A.kit ? [A.kit.animOption] : []),
      { id: 'count', label: 'Questions', type: 'select', choices: [{ v: 10, label: '10' }, { v: 15, label: '15' }, { v: 20, label: '20' }, { v: 30, label: '30' }], default: 10 },
      { id: 'cat', label: 'Category', type: 'select', choices: [{ v: 'all', label: 'Everything' }].concat(CATS.map((c, i) => ({ v: i, label: c }))), default: 'all' },
      { id: 'diff', label: 'Difficulty', type: 'select', choices: [{ v: 'ramp', label: 'Easy to hard' }, { v: 0, label: 'Easy' }, { v: 1, label: 'Medium' }, { v: 2, label: 'Hard' }, { v: 'mixed', label: 'All mixed' }], default: 'ramp' },
      { id: 'speed', label: 'Speed bonus', hint: 'Faster right answers score extra', type: 'toggle', default: true },
      { id: 'streak', label: 'Streak bonus', hint: 'Right answers in a row score extra', type: 'toggle', default: true },
      { id: 'penalty', label: 'Wrong answers cost points', hint: 'Lose 50 for a wrong answer (not for running out of time)', type: 'toggle', default: false },
      { id: 'time', label: 'Time per question', type: 'select', choices: [{ v: 10, label: '10 sec' }, { v: 15, label: '15 sec' }, { v: 20, label: '20 sec' }, { v: 30, label: '30 sec' }], default: 15 }
    ],
    cover(){
      return '<svg viewBox="0 0 512 512"><rect width="512" height="512" fill="#faf8f3"/><rect x="70" y="60" width="372" height="200" rx="8" fill="#fff" stroke="#1a1a1a" stroke-width="8"/>' +
        '<text x="256" y="205" text-anchor="middle" font-family="Georgia,serif" font-weight="700" font-size="150" fill="#1a1a1a">?</text>' +
        [['#c4503e', 70, 300], ['#3b6ea8', 266, 300], ['#4d8a5c', 70, 384], ['#e3b23c', 266, 384]].map(a => `<rect x="${a[1]}" y="${a[2]}" width="176" height="64" rx="8" fill="${a[0]}" stroke="#1a1a1a" stroke-width="6"/>`).join('') + '</svg>';
    },
    init, action, redact, result, mount,
    _: { BANK, CATS, deck, POOL }
  });
})();
