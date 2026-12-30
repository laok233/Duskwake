import {enemies,areaAt} from './land.js';
import {isBoss} from './rules.js';
import {planMove} from './moves.js';
import {clamp} from './math.js';

// The first leaf came with the pilgrim's sword. Add the rest as the player
// meets their owners. Slain guardians also fill old saves' missing pages.
export const pagesFor=s=>enemies.filter(a=>a.id==='loner'||s.encounters.includes(a.id)||s.slain.includes(a.id));
export function firstPage(g){
  const foes=pagesFor(g.save);
  const recent=[g.target?.id,g.battle&&g.boss.id,g.save.encounters.at(-1),g.save.slain.at(-1)];
  return recent.find(id=>foes.some(o=>o.id===id))||foes[0].id;
}
const entries={
  loner:'The last watchman of the ridge still salutes every red cloak. Only the raised sword gives him away.',
  vigil:'Long after the road washed away, she kept one eye on the valley and one on the cleaver hidden in the grass.',
  watch:'He cut his name from the muster roll and wore the scrap under his steel collar.',
  pine:'Laine remembers a knight who planted a pine for every traveler lost to the fire. The slope is thick with them.',
  crow:'The ash singers learned to hold one last note in their mouths. It burns until they let it go.',
  ash:'Havelin cooled the roots of Cinderwood with his own drinking water. He has never forgiven the keeper who lit the hill.',
  shore:'A deckhand on the last ship out of Salt. When the land rose, he swore he could still hear the keel scraping rock.',
  lance:'They were paid in pearls. Each guard wore the first one behind a shield boss for luck.',
  salt:'Thessa kept the sea in three green bottles. On the morning the ships stopped coming, she drank them dry.',
  beast:'Every dawn this rider ties a bridle to the same stone and waits for a horse that drowned below the cliffs.',
  roost:'When the western bell cracked, the high cantor learned to sing the missing pitch.',
  frost:'At dusk he counts each spearhead along the road. He always comes up one short.',
  silent:'A vow of silence kept the first librarians from waking the Hart. The last of them have forgotten how to speak.',
  tutor:'The Reader worked by the sound of the tide. One wave to turn the page, one to wash the ink away.',
  knell:'The Custodian cuts a sliver from every broken mirror and sets it in the crown. Each shard remembers a face.',
  watcher:'He bound the last dry book in his cloak. No one has ever seen him open it.',
  hart:'Sere’s antlers grow a new branch each time a name washes out of the Archive.',
  quill:'Scouts of the lower pass carried no ink. They scratched their reports into thin blue sheets of ice.',
  scribe:'The Moon Scribe ruled the night sky in silver. Even now the stars keep to their appointed lines.',
  helm:'The first warden measured the snow with her spear. The last one still carries its marks.',
  cairn:'Each stone on the eastern path bears the initials of a climber. Someone has left a blank one by the summit.',
  astral:'Vael watched the astronomers leave their instruments one by one. His wings kept time for the empty room.',
  slag:'The sentinel’s brass helm rings softly when the sluice opens. Old hands used to call it the dinner bell.',
  smith:'The keeper stands where the cool water ran. The wheel has left its shape in both palms.',
  olm:'Olm taught the apprentices to strike once and listen. Four answers from the floor meant the fire was ready.',
  avara:'The smiths fed Avara soft copper from their hands. When the forge went cold, she slept around the last warm mold.',
  hedge:'His shield is made from the first apple tree on the island. Every spring the rim puts out small pink flowers.',
  rooks:'The people of Rookstead left coins in the roadside grass, hoping the thief would leave the flour wagons alone.',
  saltwind:'The Augur once read the weather by the color of a flame. A red light in the tower meant a storm by morning.',
  wold:'Riders knew her by the blue tassel of her lance. She waited each winter for an order that never came.',
  moss:'Moss wore the green glass from the abbey window as a crown. Rain followed even into the empty nave.',
  rusk:'The miller’s apprentice tied a sail to each arm and spun until his feet left the hillside. His master never saw him land.',
  talus:'The captain gave the bells his name as surety for the gates. Though his orders changed, the watchers heard only the bells.',
  keeper:'Orra feared the quiet that came after the last toll. With one blow of the great hammer, the Keeper stretched a single note across forty years.'
};
// Each sample supplies the real attack selector with sequence, range and
// phase. The value in the first column is checked against the live move ID.
const patterns={
  guard:[['cut',0,2],['chop',2,2]],
  raider:[['slash',0,2],['slash',1,2]],
  mage:[['bolt',0,8],['bash',0,2]],
  lancer:[['thrust',0,3],['sweep',1,3]],
  moss:[['garland',0,8],['bolt',1,7],['hail',2,5]],
  rusk:[['sails',0,4],['smash',1,5],['hew',2,3]],
  talus:[['standard',0,5],['smash',1,4],['hew',2,3]],
  ash:[['reap',3,3],['hew',0,3],['smash',1,5]],
  salt:[['hail',2,7],['bolt',0,8],['bash',0,2]],
  knell:[['refraction',0,4],['smash',1,4],['hew',2,3]],
  tutor:[['undertow',0,8],['bolt',1,8],['hail',2,5]],
  scribe:[['moonrise',0,7],['hail',2,2],['bolt',1,7]],
  olm:[['furrow',0,5],['hook',2,3],['smash',1,4]],
  hart:[['stamp',0,4],['gore',1,9],['toss',1,4],['prism',0,9,2],['shatter',2,4,2]],
  astral:[['meridian',1,4],['talons',2,4],['pinions',0,9],['dive',2,9],['wing',0,4],['starfall',2,5,2]],
  avara:[['coil',2,4],['breath',0,9],['pounce',1,10],['snap',3,4],['cinders',4,4,2]],
  keeper:[['quake',0,4],['cleave',1,4],['crush',2,4],['pillar',3,4],['charge',1,10],['barrage',0,9],['downpour',3,6,2]]
};
const tactics={
  cut:['Sword cut','Watch the elbow. Raise your shield just before the blade comes across, then counter with a heavy strike.'],
  chop:['Overhead chop','Wait for the blade to rise above the helmet. Roll to one side as it drops, then strike from behind.'],
  slash:['First slash','A second cut often follows. Parry the first or keep your shield up until the second passes.'],
  follow:['Return slash','The return is faster. Roll through it to land behind the blade, then take a quick strike.'],
  bolt:['Spirit volley','Strafe as the staff flashes. At long range the bolts spread apart, leaving gaps to move through.'],
  single:['Ember bolt','Step across the line of fire or send a spirit bolt of your own to interrupt the caster.'],
  bash:['Staff bash','At close range the caster sweeps with the staff. Block the swing and close the gap.'],
  thrust:['Lance thrust','The tip travels farther than it looks. Roll across the thrust for a clear attack on the flank.'],
  sweep:['Lance sweep','A broad sweep follows the first thrust. Parry it or roll in toward the wielder.'],
  garland:['Rain garland','Six circles form around your feet. Run toward Moss or straight away before the center erupts.'],
  sails:['Four sails','As the blade spins, four bolts travel diagonally outward. Back out of blade range and hold the line in front of Rusk.'],
  standard:['Break the line','The captain lunges behind the shield. Dodge to the side and jump the ground wave. A parry cannot stop the lunge.'],
  reap:['Ash reaping','The axe sweeps wide and sends a ring along the ground. Roll inward through both hits.'],
  hew:['Cross cut','A short windup can lead into a second blow. Parry the opening cut to break the chain.'],
  smash:['Leaping smash','The guardian steps forward before the weapon falls. Dodge to the side once the step begins.'],
  hail:['Glass hail','Move away from the lit circles. The center erupts last, so wait before crossing it again.'],
  refraction:['Refraction','A crescent slash releases four shards. Leave melee range and stand midway between the two inner shards.'],
  undertow:['Undertow','Two rings spread across the floor a second apart. Jump each one or break the Reader’s poise before the cast.'],
  moonrise:['Moonrise','Five frost marks cut across your path. Move toward the Scribe when the line appears.'],
  furrow:['Furnace furrow','Four eruptions follow the hammer. Move sideways out of the line. The first blow cannot be parried.'],
  hook:['Hammer hook','Olm jabs with the haft at close range. Raise your shield when he draws his elbow in.'],
  stamp:['Glass tremor','Back out of reach of the hooves. Jump the expanding ring and punish the landing.'],
  gore:['Antler charge','When the antlers lower, wait for the lunge and roll across its path. A parry cannot stop the charge.'],
  toss:['Antler sweep','Roll into the sweep and stay near a hind leg. A heavy strike there can break Sere’s poise.'],
  prism:['Prism','Five shards spread from the antlers. At distance, move between two of them or roll through the volley.'],
  shatter:['Shatter','Watch the floor when the Hart lifts its head. Leave the bright circles before the glass bursts.'],
  meridian:['Meridian','The two beams turn together. Jump as the nearest beam reaches your feet. In the second phase they travel farther.'],
  talons:['Falling talons','Roll under the descending claws or back away and jump over the ground wave.'],
  pinions:['Silver pinions','Vael fans blades out from both wings. Dodge sideways just before the center blade reaches you.'],
  dive:['Starwing dive','Wait for the wings to draw in. Roll across the flight path and catch Vael on the landing.'],
  wing:['Wing sweep','The wing reaches around the body. Roll through the feathers instead of circling the beak.'],
  starfall:['Starfall','Move between the pools of light. They burst in sequence, with the center last.'],
  coil:['Tail sweep','Avara winds up in the opposite direction before the tail comes around. Jump over it or roll through it.'],
  breath:['Furnace breath','Move beneath the jaw before the flame sweeps across the floor. From farther out, roll through the fire.'],
  pounce:['Crushing leap','Move sideways as the drake rises. In the second phase a shockwave follows the landing.'],
  snap:['Bite','The head draws back briefly before the bite. A well-timed guard opens the drake to a counter.'],
  cinders:['Cinder rain','Leave the ember circles before they erupt. Look up again quickly to catch the next attack.'],
  quake:['Choir quake','The hammer lands first. Leave its reach and jump the ring as it passes. A shield cannot stop the wave.'],
  cleave:['Great cleave','The wide swing leads into a faster return. Keep stamina for the second blow.'],
  crush:['Return blow','A short return swing follows the cleave. Parry when the hammer crosses the shoulder.'],
  pillar:['Pillar strike','Wait for the step, then roll to the side of the hammer. The narrow strike leaves the Keeper’s back exposed.'],
  charge:['March of bronze','At range, watch for the hammer drawing back. Roll sideways when Orra rushes forward.'],
  barrage:['Bell sparks','A fan of sparks spreads across the choir. Step into a gap or guard facing Orra to reduce the damage.'],
  downpour:['Bronze rain','Leave the marked ground. The last eruption strikes the spot where you stood when the cast finished.']
};
export function study(g,id,index=0){
  const foe=g.foes.find(a=>a.id===id);
  const sequence=patterns[id]||patterns[foe.type];
  const [kind,series,d,phase=1]=sequence[index];
  const actor={id,type:foe.type,series,phase,reach:foe.reach,x:0,y:0,z:0,dir:0,speed:0,
    stride:0,skillCd:0,guardPose:0,deathT:0,hurt:0};
  const move=actor.action={...planMove(actor,d,g.guided),t:0};
  const code=kind==='slash'&&series===1?'follow':kind==='bolt'&&move.ranged===1?'single':kind;
  const [title,tip]=tactics[code];
  return {actor,move,kind,title,tip,n:sequence.length,index,home:foe.home,name:foe.name,
    place:areaAt(foe.home.x,foe.home.z),rank:isBoss(foe)?'Boss':foe.unique?'Guardian':'Soldier',
    story:entries[id],health:foe.maxHp,poise:foe.maxPoise,
    amber:Math.round(foe.worth*(1+(g.save.cycle-1)*.19)),fallen:g.save.slain.includes(id)};
}
export function seekMove(move,fraction){
  move.t=clamp(fraction)*move.duration;
  if(move.t<move.wind)return 'Windup';
  if(move.t<move.wind+move.active)return move.reach?'Strike':'Cast';
  return 'Recovery';
}
