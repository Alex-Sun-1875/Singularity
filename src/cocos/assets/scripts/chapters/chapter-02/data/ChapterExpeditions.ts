import type {Point} from '../../../core/Contracts';

type Copy=readonly [zh:string,en:string];
type Location=readonly [x:number,z:number];
interface ExpeditionClue {area:string;at:Location;title:Copy;text:Copy}
interface ExpeditionControl {
 at:Location;
 title:Copy;
 prompt:Copy;
 right:Copy;
 result:Copy;
 wrong:Copy;
 retry:Copy;
 guardAt:Location;
 guardLevel:number;
 guards:readonly string[];
 clearTitle:Copy;
 responseAt:Location;
 response:Copy;
}
interface Expedition {
 id:string;
 title:Copy;
 opensAfter:string;
 briefingAt:Location;
 briefing:Copy;
 clues:readonly [ExpeditionClue,ExpeditionClue,ExpeditionClue];
 controls:readonly [ExpeditionControl,ExpeditionControl];
 chestAt:Location;
}

/** One rumor, three physical clues and two separately operated sites per trail. */
export const CHAPTER_EXPEDITIONS:readonly Expedition[]=[
 {
  id:'balance',title:['铸铜配重的账外库','The Off-Book Counterweight Cache'],
  opensAfter:'early:c2-field-hoist',briefingAt:[-29,-16],
  briefing:['井架修好后，旧配重背面露出一条账外归还路线。先拓下近侧的燕尾印，再追查谁把工匠的备用件单独封存。','The repaired hoist exposes a return route on its old counterweight. Copy the dovetail stamp and trace the workers spare parts.'],
  clues:[
   {
    area:'H05',
    at:[-12,-24],
    title:['配重背面的燕尾印','Dovetail stamp on the counterweight'],
    text:['燕尾朝卸货的一侧，是铁契公署的退件标。把秤臂落到空盘一侧，才能读出底下的借领号。','The dovetail points to the unloading side. At the contract office, lower the arm over the empty pan to expose the loan number.'],
   },
   {
    area:'H11',
    at:[-34,19],
    title:['空盘下压着的借领单','Loan slip under the empty pan'],
    text:['工匠撤离时把备用件转到伤工棚街，藏在独立灯座下方。细铜线供照明，粗铁线是后来加的抽取支线。','The workers moved their spares to the shelter street, beneath its independent lamp. The thin copper line powers the lamp; the heavy iron line was added for extraction.'],
   },
   {
    area:'H06',
    at:[-26,20],
    title:['灯线座后面的签封','Seal behind the lamp fitting'],
    text:['签封上的燕尾和借领号吻合。独立灯线仍可照明，原来的归还箱就在暗格里。','The dovetail and loan number match. The independent light still works, revealing the original return chest.'],
   },
  ],
  controls:[
   {
    at:[24,-23],
    title:['按燕尾印卸下公署秤臂','Release the office scale by its stamp'],
    prompt:['秤臂下有满盘和空盘两条刻线。按拓印指示卸力，借领单才不会被秤架压住。','The scale has a full-pan and an empty-pan mark. Follow the rubbing to avoid pinning the slip under the frame.'],
    right:['把秤臂落向空盘','Lower the arm over the empty pan'],
    result:['秤臂停稳，声响引来一队押运兵。守住秤架，再取借领单。','The mechanism settles but alerts an escort squad. Secure the scale before taking the slip.'],
    wrong:['压住仍有货的满盘','Lower the arm over the loaded pan'],
    retry:['满盘又把秤臂顶回了原位。重看燕尾指向再试。','The loaded pan pushes the arm back. Recheck the dovetail and try again.'],
    guardAt:[10,-15],
    guardLevel:14,
    guards:['R2-1','R2-2','R2-4','R2-1'],
    clearTitle:['守住卸货秤架','Secure the unloading scale'],
    responseAt:[-24,11],
    response:['秤架下方已清空，从另一侧检查借领单有没有被压坏。','The scale is clear. Check the slip from the opposite side.'],
   },
   {
    at:[24,17],
    title:['切换料架的独立灯线','Switch the rack to independent lighting'],
    prompt:['细铜线通暗格灯座，粗铁线仍连军用抽取。先按借领单核对两线。','The thin copper line feeds the recess lamp. The heavy iron line still draws power for the army. Compare both with the slip.'],
    right:['断粗铁线，让细铜灯线继续通电','Cut the heavy line and keep the copper lamp live'],
    result:['暗格亮起，失去信号的巡检机转来查验。','The recess lights up and inspection machines approach the lost signal.'],
    wrong:['拔掉细铜线，给军用支线送电','Pull the lighting cable and restore army extraction'],
    retry:['暗格重新暗了下去。灯座需要那根细线。','The recess goes dark. Its lamp needs the thin cable.'],
    guardAt:[17,12],
    guardLevel:14,
    guards:['MACHINE_CINDER_CRAWLER','MACHINE_SCRAP_SCARAB','BEAST_ASH_SPITTER','MACHINE_SCRAP_SCARAB'],
    clearTitle:['拦下灯座旁的巡检组','Stop the inspectors by the lamp fitting'],
    responseAt:[-16,15],
    response:['巡检机停下，顺着亮灯一侧去核对封签。','The machines are down. Follow the lit branch to the seal.'],
   },
  ],
  chestAt:[-31,28],
 },
 {
  id:'signal',title:['回索上的无名旗','The Unmarked Return Pennant'],
  opensAfter:'early:c2-field-road-return',briefingAt:[-26,-12],
  briefing:['古道回撤记号旁挂着半幅无名旗。找齐古道、吊崖和公署的旗号，可以追回被误收的撤离信号箱。','Half an unmarked pennant hangs by the return sign. Follow signals at the old road, cliff and office to find the confiscated signal chest.'],
  clues:[
   {
    area:'H16',
    at:[-37,15],
    title:['缝了白边的半幅旗','Half a white-edged pennant'],
    text:['白边压在结绳内侧，意思是从靠山一侧把人接回来。去天索吊崖，先松靠谷的空货索，再压紧靠山的回索。','The white edge is stitched inside the knot: pull evacuees back uphill. At the cliff, slacken the empty valley freight line before securing the uphill return line.'],
   },
   {
    area:'H15',
    at:[-29,21],
    title:['回索铃下的旗号盘','Signal disc under the return bell'],
    text:['一长两短是工匠的回撤旗号。收走信号箱的人把它锁进岩炉镇的军需分库，先开双门架的侧门让传动轮卸力。','One long and two short signals identify the workers. Their chest is in the township store. Open the side shutter of its double frame to unload the drive wheel.'],
   },
   {
    area:'H02',
    at:[30,22],
    title:['侧门框上的夹缝印','Stamp in the side shutter'],
    text:['夹缝的旗号与回索铃一致。信号箱从主门后移到了侧架，封签仍完整。','The stamp matches the return bell. The signal chest has been moved to the side rack, with its seal intact.'],
   },
  ],
  controls:[
   {
    at:[-20,9],
    title:['复位吊崖的回索夹','Reset the cliff return clamp'],
    prompt:['两根索还在交叉受力。用无名旗上的白边识别靠山回索。','Both lines are still under load. Use the white edge on the pennant to identify the uphill return line.'],
    right:['先松谷侧空货索，再紧靠山回索','Slack the valley freight line, then tighten the uphill return'],
    result:['回索铃发出一长两短，守索兵沿平台追来。','The bell sounds once long and twice short. The rope guards approach.'],
    wrong:['把两根索一起压死','Clamp both ropes together'],
    retry:['两根索互相拉偏，回索铃没有响。卸掉空货索的力再试。','The ropes pull each other out of line. Unload the empty freight line first.'],
    guardAt:[-19,13],
    guardLevel:17,
    guards:['R2-1','R2-1','R2-2','R2-4'],
    clearTitle:['打退回索平台的守兵','Repel the return-platform guards'],
    responseAt:[-27,-14],
    response:['回索平台稳住了。查看铃下的旗号盘。','The platform is secure. Inspect the disc under the return bell.'],
   },
   {
    at:[16,-23],
    title:['让双门架从侧门卸力','Unload the double frame at its side shutter'],
    prompt:['主门齿轮仍啮合在卷轮上。旗号盘的缺口对应侧门。','The main gate is still engaged with the drive wheel. The slot on the signal disc matches the side shutter.'],
    right:['开侧门，等齿轮脱开后锁住主门','Open the side shutter and lock the main gate once the gear disengages'],
    result:['双门卸力，军需看守从后院折返。','The frame unloads. Quartermaster guards return through the yard.'],
    wrong:['从主门硬拖卷轮','Force the drive wheel through the main gate'],
    retry:['传动齿卡住了主门。先走旗号盘指明的侧门。','The gears jam the main gate. Start with the shutter shown on the disc.'],
    guardAt:[16,6],
    guardLevel:17,
    guards:['R2-4','R2-2','R2-1','MACHINE_CINDER_CRAWLER'],
    clearTitle:['清出军需分库后院','Clear the township store yard'],
    responseAt:[22,14],
    response:['后院安全，侧门框的夹缝印已经可以核对。','The yard is safe. Check the stamp in the side shutter.'],
   },
  ],
  chestAt:[30,29],
 },
 {
  id:'coldlight',title:['冷渠深处的应急灯','The Emergency Lamps in the Coolant Run'],
  opensAfter:'early:c2-field-winch',briefingAt:[-24,27],
  briefing:['悬链井的回程灯仍亮，但深炉南侧少了一排。沿旧工牌找到被转移的应急灯，给后续接触留一条独立回路。','The shaft return lamps work, but the south furnace has lost a row. Follow the old work tags to recover its emergency lights.'],
  clues:[
   {
    area:'U1-09',
    at:[-22,18],
    title:['应急路标下的旧工牌','Old work tag beneath an emergency sign'],
    text:['工牌背面画着冷渠方向：先开低处回流阀，再切断上方伴热线。那组阀在天火深炉外侧，靠旧灯柱。','The tag shows coolant flow: open the low return valve, then cut the upper heating line. Look outside the deep furnace by the old lamp posts.'],
   },
   {
    area:'U1-08',
    at:[28,22],
    title:['回流阀旁压住的短图','Sketch trapped beside the return valve'],
    text:['短图把应急灯标在震炉工坊的泄压表后面。试表时只接余热回路，抽取总线必须保持断开。','The sketch marks spare lamps behind the workshop pressure gauge. Test on waste heat with main extraction disconnected.'],
   },
   {
    area:'U1-07',
    at:[-19,26],
    title:['试表座背面的小钥','Small key behind the test gauge'],
    text:['余热读数落在刻线内，旧钥能够取出。藏灯箱在同一侧，不必重新给炉室加压。','Waste heat is within the mark, leaving the key accessible. The lamp chest is on this side. No furnace repressurisation is needed.'],
   },
  ],
  controls:[
   {
    at:[-22,13],
    title:['按工牌标记恢复冷渠回流','Restore coolant return from the work tag'],
    prompt:['低阀能把回流导回冷渠，高阀通往伴热管。核对工牌上的两段顺序。','The lower valve returns coolant. The upper valve feeds heating. Verify the order on the work tag.'],
    right:['开低阀，再断高处伴热线','Open the lower valve, then cut the upper heating line'],
    result:['冷渠恢复流动，备用巡检组开始巡查低压支路。','Coolant returns and backup inspection machines patrol the low-pressure branch.'],
    wrong:['先断回流，打开高处伴热线','Close the return and reopen the upper heating line'],
    retry:['阀后读数猛升，联锁退回。先给冷渠留好回流。','Pressure spikes and the interlock resets. Provide a coolant return first.'],
    guardAt:[13,16],
    guardLevel:18,
    guards:['MACHINE_CINDER_CRAWLER','MACHINE_SCRAP_SCARAB','R2-4','BEAST_ASH_SPITTER'],
    clearTitle:['拦住冷渠巡检组','Stop the coolant-channel patrol'],
    responseAt:[19,18],
    response:['巡检组已经停止。冷渠边夹着一张应急灯短图。','Inspection has stopped. A sketch of the emergency lights is wedged by the channel.'],
   },
   {
    at:[24,21],
    title:['给泄压试表接上独立余热线','Power the pressure gauge on its own waste-heat line'],
    prompt:['抽取总线已断开。短图上较细的一支来自余热换向器。','Main extraction is disconnected. The thinner branch in the sketch comes from the waste-heat selector.'],
    right:['接余热细线，检查压力仍在安全区','Connect waste heat and verify the pressure stays safe'],
    result:['试表亮了，警戒机构从侧廊过来。保持撤离线通畅。','The gauge lights up and the side-gallery sentries approach. Keep the exit clear.'],
    wrong:['合回抽取总线给试表供能','Restore main extraction to power the gauge'],
    retry:['总线会给旧炉重新加压，联锁拒绝了操作。按短图切到余热。','The interlock rejects repressurising the old furnace. Switch to waste heat as shown.'],
    guardAt:[-14,24],
    guardLevel:19,
    guards:['MACHINE_CINDER_CRAWLER','MACHINE_CINDER_CRAWLER','R2-2','MACHINE_SCRAP_SCARAB'],
    clearTitle:['守住独立余热试表','Defend the waste-heat gauge'],
    responseAt:[-23,19],
    response:['侧廊已安全。走到试表座后核对钥匙和藏灯箱。','The gallery is safe. Inspect the key and lamp chest behind the gauge.'],
   },
  ],
  chestAt:[-29,29],
 },
 {
  id:'bridge',title:['桥背面留给下一班的物资','Supplies for the Next Bridge Crew'],
  opensAfter:'m4_bridge_open',briefingAt:[33,-19],
  briefing:['桥落下后，近岸手柄旁露出被压住的交班页。过桥找旧储料库，让后面的工匠带着修桥物资接班。','Lowering the bridge exposes a handover sheet by the near handle. Cross to find supplies for the next repair crew.'],
  clues:[
   {
    area:'H08',
    at:[36.5,-26.5],
    title:['桥手柄下面的交班页','Handover sheet beneath the bridge handle'],
    text:['交班页上画的是回收架，不是武备台的奖励封签。到军械岸，先锁住靠地面的回程挡爪，再松上方捆带。','The sheet shows a recovery rack distinct from the armoury seal. On the far bank, lock the lower pawl before releasing the upper strap.'],
   },
   {
    area:'H09',
    at:[28,25],
    title:['回收架上的旧库号','Store number on the recovery rack'],
    text:['库号指向巨岩矿门。右侧引轮仅通卸料面，左侧仍连接旧门锁。先停左轴，再开右侧检修门。','The number points to the mine gate. The right pulley feeds the landing, while the left shaft still drives the lock. Stop the left shaft before opening the right service door.'],
   },
   {
    area:'H10',
    at:[-24,26],
    title:['检修门内的回收封签','Recovery seal inside the service door'],
    text:['封签和交班页的批次吻合。找到了下一班工匠的桥修储料，原武备台的领奖记录单独保留。','The batch matches the handover sheet. The next crew supplies are here, separate from the armoury rewards.'],
   },
  ],
  controls:[
   {
    at:[21,-16],
    title:['先卡住军械岸回收架的下挡爪','Secure the recovery rack lower pawl'],
    prompt:['旧捆带承受吊架的余力。交班页记着先卡下挡爪。','The strap still carries the rack load. The handover sheet says to secure the lower pawl first.'],
    right:['卡下挡爪，再放松上方捆带','Set the lower pawl, then slacken the upper strap'],
    result:['回收架落稳，装卸巡逻队过来核对。','The rack settles and a loading patrol closes in.'],
    wrong:['直接割开上方捆带','Cut the upper strap at once'],
    retry:['捆带在受力，割开会把储料夹落。先卸到下挡爪。','The loaded strap would drop the supplies. Transfer the load to the pawl.'],
    guardAt:[12,5],
    guardLevel:19,
    guards:['R2-1','R2-2','R2-4','MACHINE_CINDER_CRAWLER'],
    clearTitle:['击退军械岸装卸巡逻队','Repel the armoury loading patrol'],
    responseAt:[23,17],
    response:['回收架保持锁定。继续核对架背面的旧库号。','The rack remains secured. Read the old store number on its back.'],
   },
   {
    at:[18,-18],
    title:['停下旧门轴，打开矿门右侧检修面','Stop the old shaft and open the right service landing'],
    prompt:['库号后画了两只引轮，右轮与卸料面相连。左轴仍在带动旧锁。','The store diagram shows two pulleys. The right one opens the landing; the left shaft still drives the lock.'],
    right:['停左轴，再打开右侧检修门','Stop the left shaft, then open the right service door'],
    result:['左轴停止，矿门里最后一队护卫开始巡查。','The shaft stops. The last mine-gate patrol starts sweeping the landing.'],
    wrong:['两边一起放开引轮','Release both pulleys at once'],
    retry:['左轴拖动旧锁，右侧检修门重新闭合。先停左轴。','The left shaft pulls the lock and closes the right door. Stop it first.'],
    guardAt:[9,12],
    guardLevel:20,
    guards:['R2-1','R2-2','MACHINE_CINDER_CRAWLER','R2-4','MACHINE_SCRAP_SCARAB'],
    clearTitle:['清出矿门的检修面','Secure the mine service landing'],
    responseAt:[-22,18],
    response:['检修面清空。进去检查储料封签，并取桥修工具。','The landing is clear. Check the seal and collect the bridge repair tools.'],
   },
  ],
  chestAt:[-27,29],
 },
];

export const expeditionPoint=([x,z]:Location):Point=>({x,z});
export const expeditionEventId=(id:string,step:string)=>`c2-expedition-${id}-${step}`;
export const expeditionClueId=(id:string,index:number)=>`highland-${id}-${index}`;
export const expeditionChestId=(id:string)=>`highland-${id}-cache`;
export const isExpeditionEvent=(id:string)=>id.startsWith('c2-expedition-');
export const isExpeditionGuard=(id:string)=>id.startsWith('early-pacing-c2-expedition-');
