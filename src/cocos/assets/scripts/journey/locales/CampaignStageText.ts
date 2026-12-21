import {registerMessages} from '../../shared/i18n/Localization';

const english:Record<string,[string,string]>={
 'c1-traces':['Tracks at Dusk','Read the crossing tracks and give the refugees a safe way out.'],
 'c1-mill':['Reclaim the Broken Wheel Mill','Rescue the keeper after the battle and investigate the footsteps below.'],
 'c1-herd':['Push Back the Hunt','Count six real kills, then help the migrating herd through its last obstacle.'],
 'c1-nailos':['Nailos, the Drowned Bell Gargoyle','Plan the riverbank evacuation, then take the wheel cellar through the storehouse to the Drowned Bell Chamber. Defeat Nailos, recover the key and return to the mill to light the road for the grain wagons.'],
 'c1-camp':['The Greycloak Camp','Defeat the guards and compare the detention order with the missing workers.'],
 'c1-letter':['The Recent Date on the Letter','Recover the case and read the appeal that contradicts an eighteen-year-old death record.'],
 'c1-sentinel':['The Old Army Wakes','Pass the sentinels and verify what their old orders still protect.'],
 'c1-table':['Supper with the Fallen','Hear Evelyn and Mira at the table. Ask questions or keep your independence.'],
 'c1-cells':['Two Approaches to the Cells','Check the service route and free the workers through combat or dismantling the lure.'],
 'c1-exit':['Actually Leaving the Cells','Clear the evacuation route, secure the support and inspect the far end before leading the workers out.'],
 'c1-captain':['Mordran, Iron Lord of the Pass','The freed workers and grain carts are stuck at the pass. Face Mordran and secure a way through.'],
 'c1-gate':['Raise the Barrier Yourself','Raise the barrier and keep the original source of the Unfading Oath reward.'],
 'c1-return':['Those Who Returned','Make room for the workers, then return to the table. Cooperation and independence both finish the chapter.'],
 'c2-front':['The Mountain Inn at War','Two names are missing from Ida’s evacuation roll. Compare the accident accounts and decide what evidence to carry.'],
 'c2-orders':['Who Receives the Requisition','Keep the dates and the seal, then ask the handover watch who added “all clear” after the accident.'],
 'c2-workshop':['Defend the Mirror Workshop','Defeat the fixed formation threatening the workers evacuation route.'],
 'c2-stop':['Bring the Workshop to Rest','Evacuate the workers, clear the beasts from the route and verify both sides of the shutdown.'],
 'c2-heat':['A Reversible Trial','Turn the cooling vanes and read both the heating and return marks.'],
 'c2-quarry':['Two Pieces of Quarry Evidence','Clear the beasts near the brake, then rescue a witness or preserve the cargo tags.'],
 'c2-evidence':['After Taking the Evidence','Arrange a witness reception or verify the tags. Do not repeat the mutually exclusive route.'],
 'c2-post':['The Ridge Post Decision','Negotiate, isolate the alarm before fighting, or face the real defenders.'],
 'c2-post-return':['After the Post Lets You Through','Resolve the reception, armament storage or battle damage left by your chosen method.'],
 'c2-command':['Orders and the Old Record','Compare Tarek’s signed accident report with the old orders at the outpost to find out how to end contact.'],
 'c2-gareth':['Gareth, the Sunken Harbor Knight','Agree with Ida on a recall signal, defeat Gareth at the landing and recover the order to release the boats.'],
 'c2-oath':['The Oath Array Answers','Resolve the array at the consoles or in battle, then clear the remaining patrol machines and check the aftermath.'],
 'c2-pressure':['A Way Back from the Furnace','Release the pressure, clear the creatures on the way back and verify an open retreat.'],
 'c2-interlock':['The Order and the Bell Key','Check the diagram with Bren at the fortress and release the interlock with the key from Nailos.'],
 'c2-bridge':['Lower the Mining Bridge','With the interlock open, reconnect the handle and lower the bridge to the armory shore.'],
 'c2-armory':['The Armory Beyond the Bridge','Cross to the armory and collect the equipment and supplies the workers left there.'],
 'c2-hrag':['Hrag, the Torchsnuff Wolf King','Agree on a rescue with Ida and Bren, then double back through the fortress to the sluice. Defeat Hrag outside and bring the stranded family back.'],
 'c2-contact':['A Contact You Can End','Try the withdrawal signal from the sluice, then correct the accident record and hand over the outside gate key at the inn.'],
 'c3-wind':['Two Trails in the Wind','Defeat the ambushers on the north shore and trace the child listed twice on the roll.'],
 'c3-roll':['An Empty Ship','Compare the tickets, then shade the lantern workshop mirror to test the second ship.'],
 'c3-bells':['Bells Against the Wind','Clear the hill and read the withdrawal protocol in the old hall.'],
 'c3-descent':['The Dry Stairs','Secure the lower hall and read the archive under the bells.'],
 'c3-gate':['Names Under Water','Read the maintenance log. Fight the keeper or release the pressure from inside.'],
 'c3-archive':['Chisel Marks','Read the carving from both angles and compare it with the modern rubbing.'],
 'c3-mirrors':['Abyssal Tidebeast','Disable the mirrors from the gallery or defeat the custodian. Follow the plans back to the northeast channel of the Sunken Bell Sanctuary and defeat the Abyssal Tidebeast to free the guide rope.'],
 'c3-reeds':['Echoes in the Reeds','Clear an escape route and weigh the wreck. The second ship has no draft.'],
 'c3-seals':['Blackened Seals','Reclaim the warehouse and compare the shipping records with the refunds.'],
 'c3-crane':['Under the Crane','Clear the platform and lock the crane to lower the bridge.'],
 'c3-ash':['Ash Tide Commander','Defeat the commander and his guards, verify the cargo and choose a seal.'],
 'c3-return':['One Name Each','Return the roll and let the passengers answer for themselves.'],
};
/** Semantic stage IDs own their bundled copy, independently of reward receipts. */
export function localizeCampaignStages<T extends {id:string;name:string;story:string}>(stages:T[]):void {
 const zh:Record<string,string>={},en:Record<string,string>={};
 for(const stage of stages){zh[stage.id+'.title']=stage.name;zh[stage.id+'.story']=stage.story;const copy=english[stage.id];if(!copy)throw new Error('Missing stage translation: '+stage.id);en[stage.id+'.title']=copy[0];en[stage.id+'.story']=copy[1];}
 const text=registerMessages('campaign-stages',zh,en);
 for(const stage of stages){stage.name=text(stage.id+'.title',{},'zh-CN');stage.story=text(stage.id+'.story',{},'zh-CN');}
}
