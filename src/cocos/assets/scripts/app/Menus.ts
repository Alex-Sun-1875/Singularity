import {BUILD_PROFILE} from '../shared/BuildProfile';
import {renderShopPanel,shopGreeting} from '../trading/runtime/ShopPanel';
import {tradingText} from '../trading/locales/TradingText';
import {guideText,topics,guideDetails} from '../progression/locales/GuideText';
import {trainingText} from '../debug/locales';
import {BUILD_INFO} from './BuildInfo';
import {currentLocale} from '../shared/i18n/Localization';
import {cinematicText as ct} from '../cinematics/locales';
import type {GameSession} from '../core/GameSession';
import {EQUIPMENT,MERCHANTS,canonicalMerchant,type EquipmentSlot} from '../data/equipment/Equipment';
import {getArea,AREAS} from '../data/world/WorldData';
import {campaignPrerequisiteTargets} from '../campaign/common/CampaignNavigation';
import {Hud} from './Hud';
import type {SkillId} from '../progression/common/SkillChecks';
import {SKILL_CHECKS} from '../data/progression/SkillChecks';
import {COMBAT_RULES} from '../data/combat/PureSkills';
import {renderAppearancePanel} from '../equipment/runtime/CharacterPanel';
import {renderEquipmentGallery} from '../equipment/runtime/EquipmentGallery';
import {renderCombatPanel,discardCombatSkillPreview} from '../progression/runtime/CombatPanel';
import {renderJourney} from '../journey/runtime/JourneyPanel';
import {adventureJournalRoute} from '../journey/common/AdventureJournalRoutes';
import {specialQuestNotices} from '../journey/common/AdventureJournal';
import {isArtifactClue} from '../data/treasure/TreasureCatalog';
import {journalUiText} from '../journey/locales/AdventureJournalUiText';
import {chapterForArea} from '../data/journey/ChapterJourney';
import {taskPanelText} from '../journey/locales/TaskPanelText';
import {SHOP_SERVICES} from '../data/trading/Shops';
import {renderForging} from '../crafting/runtime/ForgingPanel';
import {renderGemPanel} from '../gems/runtime/GemPanel';
import {redemptionText} from '../redemption/locales';
import {renderPetPanel} from '../pets/runtime/PetPanel';
import {renderBackpackChests,renderBackpackMaps} from '../treasure/runtime/BackpackChestsPanel';
import {renderGiftPanel} from '../dice/runtime/WelcomeDrawPanel';
import {renderSpiritActions} from '../pets/runtime/SpiritActions';
import {renderSpiritBestiary,spiritGuideRow} from '../pets/runtime/SpiritBestiaryPanel';
import {petUiText} from '../pets/locales/PetUiText';
import {renderEquipmentPanel,renderCharacterStats,discardAttributePreview} from '../equipment/runtime/EquipmentPanels';
import {renderBackpackStock} from '../equipment/runtime/BackpackStock';
import {renderEquipmentDismantling} from '../equipment/runtime/EquipmentDismantlingPanel';
import {CAMPAIGN_SCENES,campaignScene} from '../data/cinematics/CampaignScenes';
import {HUNTING_GROUNDS,HUNT_RESPAWN_DISTANCE,HUNT_RESPAWN_SECONDS} from '../data/world/MonsterEcology';
import {sys} from 'cc';
import type {MenuPresentation,MenuRow} from '../shared/ui/MenuPanel';
import {UI_SETTINGS_REFERENCE} from '../shared/ui/UiChrome';
import {showJourneyStart,type JourneyStartState} from '../journey/runtime/JourneyStartScreen';
import {startMenuText as startText} from '../journey/locales/StartMenuText';
import {renderProfessionPanel,renderAllocationPanel,discardPreparationPreview} from '../progression/runtime/PreparationPanels';
import {BOUNTY_LEVEL,bountyRoll} from '../automation/common/Bounty';
import {automationText as autoText} from '../automation/locales';
import {worldText} from '../world/locales';
import {campaignText} from '../campaign/locales';
import {chapterTwoChoiceHint} from '../chapters/chapter-02/common/ChapterTwoEncounters';
import {encounterText} from '../chapters/chapter-02/locales/ChapterTwoEncounterText';
import {SIDE_QUESTS} from '../journey/runtime/SideQuestPanel';
import {HIGHLAND_ERRAND_DIALOGUE} from '../chapters/chapter-02/common/HighlandErrands';
import {HIGHLAND_PATROL_FORGE,isHighlandPatrolDialogue} from '../chapters/chapter-02/common/HighlandPatrol';
import {showHomewardRingForge} from '../journey/runtime/HomewardRingForgePanel';
import {POSTINGS,DELIVER} from '../journey/common/MercenaryContracts';
import {showAchievements} from '../achievements/runtime/AchievementPanel';
export function renderMenu(hud:Hud,game:GameSession,menu:string,failure:string,page:number,merchantId:string,visited:Record<string,boolean>,saved:string,updateReady=false,guestTest=false,audio:{musicLabel?:string;combatAudioEnabled?:boolean}={},skillEffectDebug=false,start:JourneyStartState={canContinue:true,recoveryRequired:false},conversationSide?:'left'|'right'){
 const s=game.state,d=s.dialogue;
 const conversationPanel:MenuPresentation|undefined=conversationSide?{placement:conversationSide,quiet:true,width:Math.min(620,hud.width*.43)}:undefined;
 if(menu!=='checks')discardCombatSkillPreview(game);
 if(menu!=='attributes')discardAttributePreview(game);
 if(!menu.startsWith('allocation:'))discardPreparationPreview(game);
 if(menu==='title'){showJourneyStart(hud,failure,guestTest,start);return;}
 if(menu==='confirm-new'){hud.show(startText('restart.title'),(game.developmentTools.enabled?startText('restart.normal')+'\n':'')+startText('restart.body')+(start.restartError?'\n\n'+start.restartError:''),[{label:startText('restart.confirm'),action:'confirm-new'},{back:true,label:startText('restart.cancel'),action:'cancel-new'}],false,{dismissOnBackdrop:false});return;}
 if(menu==='special-quests'){
  const rows=specialQuestNotices(game).map(notice=>({label:notice.title,detail:journalUiText(notice.artifact?'artifactQuest':'secretQuest'),action:'special-quest:'+notice.id}));
  hud.showList(journalUiText('specialQuests'),'',rows,[{back:true,label:journalUiText('specialBack'),action:'close'}],hud.touchTargetSize,{placement:'left',quiet:true});return;
 }
 if(d&&!start.fromTitle){
  if(d.id===POSTINGS){hud.journal(game,visited,{mode:'journal',filter:'current'});return;}
  if(d.id===HIGHLAND_PATROL_FORGE){
   const recipe=game.highlandErrands.patrol.forgeView();
   if(recipe){showHomewardRingForge(hud,recipe,d.options);return;}
  }
  const hints=d.options.map(o=>chapterTwoChoiceHint(d.id,o.id)).filter((hint):hint is string=>!!hint);
  const body=d.text+(hints.length?'\n\n'+hints.map(hint=>encounterText('ui.choiceHint',{hint})).join('\n'):'');
  const optional=d.id===DELIVER||d.id===HIGHLAND_ERRAND_DIALOGUE||isHighlandPatrolDialogue(d.id);
  // The original optional check actions can still exist in old saves.
  // Story dialogue uses the ordinary offer, letter and investigation branches.
  const choices=d.id==='offer'?d.options.filter(o=>!o.id.startsWith('check:')):d.options;
  const actions=choices.map(option=>({label:option.label,action:'choice:'+option.id,back:optional&&option.id==='leave'}));
  hud.show(d.speaker,game.heroText(body),actions,false,conversationPanel);return;
 }
 if(s.status==='dead'&&!start.fromTitle){hud.show('旅途尚未结束','返回最近检查点。已击败的敌人、证据与战利品仍然保留。',[{label:'返回检查点',action:'retry'},{label:startText('menu'),action:'title'}]);return;}
 if(!menu){hud.clearModal();return;}
 if(menu==='achievements'){showAchievements(hud,game);return;}
 const journalRequest=adventureJournalRoute(menu,chapterForArea(s.area));
 if(menu==='journal'||journalRequest){hud.journal(game,visited,journalRequest);return;}
 if(menu==='spirit-bestiary'){renderSpiritBestiary(hud,game,!!start.fromTitle);return;}
 if(menu.startsWith('spirit-confirm:')||menu.startsWith('spirit-page:')){renderSpiritActions(hud,game,menu);return;}
 if(menu==='inventory-chests'||menu.startsWith('inventory-chests:')){renderBackpackChests(hud,game,menu.split(':')[1]);return;}
 if(menu==='inventory-maps'){renderBackpackMaps(hud,game);return;}
 if(renderGiftPanel(hud,game,menu))return;
 if(renderPetPanel(hud,game,menu))return;
 if(menu.startsWith('campaign-prerequisites:')){
  const id=menu.slice('campaign-prerequisites:'.length),targets=campaignPrerequisiteTargets(game,AREAS,id);
  const taskEvent=SIDE_QUESTS.some(q=>q.steps.some(step=>step===id));
  hud.showList(campaignText('event.choosePrerequisite'),`${game.campaignEventAvailability(id,true).reason}\n\n${campaignText('event.navigationHint')}`,targets.map(target=>({label:target.destination.label,detail:`${getArea(target.destination.area).name} · ${target.blocked?autoText('route.locked'):campaignText('event.navigate')}`,action:`campaign-prerequisite-go:${id}:${target.id}`,disabled:target.blocked})),[{back:taskEvent,label:taskEvent?encounterText('ui.backTask'):campaignText('event.return'),action:taskEvent?'journey-field-task:'+id+':tasks':'close'}]);return;
 }
 if(menu.startsWith('interaction:')){
  const object=getArea(s.area).objects.find(o=>o.id===menu.slice(12)&&(game.interactionVisible(o)||game.interactionAvailability(o).completed));
  if(!object){hud.show(autoText('interaction.unavailable'),autoText('task.failed'),[{label:autoText('interaction.cancel'),action:'close'}]);return;}
  const status=game.interactionAvailability(object);
  if(object.action==='campaign_event'||!status.available||status.readOnly){
   const prerequisites=!status.available&&!status.completed?campaignPrerequisiteTargets(game,AREAS,object.eventId??''):[];
   const navigation=prerequisites.length?{label:campaignText('event.goPrerequisite'),action:prerequisites.length===1&&!prerequisites[0].blocked?`campaign-prerequisite-go:${object.eventId}:${prerequisites[0].id}`:`campaign-prerequisites:${object.eventId}`}:undefined;
   const body=status.completed?`${campaignText('event.completed')}\n\n${status.reason}`:`${status.reason}\n\n${object.description}`;
   hud.show(object.label,body,status.completed||status.readOnly?[{label:worldText('interaction.return'),action:'close'}]:[navigation??{label:status.available?status.confirmLabel:worldText('interaction.locked'),action:'interaction-confirm:'+object.id,disabled:!status.available},{label:worldText('talk.later'),action:'close'}],false,conversationPanel);return;
  }
  const merchant=object.action==='merchant'?MERCHANTS[canonicalMerchant(object.merchant??object.actor??'')]:undefined;
  const title=object.id.startsWith('resident-')?object.label:merchant?.name??(object.actor?object.label.split(/[：:]/)[0]:object.label);
  const counterLines:Record<string,string>={
   supplies:'布兰把药瓶放在柜上：“红瓶补生命，其他药水按你的职业挑。要带几瓶？”',
   lorn:'洛恩搁下铁锤：“把装备给我看看。要升阶的强化石也带来。炉子另一侧的铸台可以照图纸合铸古物。”',
   jeweler:'琳娜转过细工台上的放大镜：“挑颗宝石吧。要是想镶在装备上，我也可以帮忙。”',
  };
  const body=object.id.startsWith('resident-')?object.description:merchant?(counterLines[object.merchant??'']??shopGreeting(game)):object.actor==='kael'?worldText('talk.kael'):`${object.description}\n\n${object.action==='journey_task'?worldText('talk.task'):status.reason}`;
  const choice=merchant?worldText('talk.shop'):object.action==='journey_task'?autoText('interaction.investigate'):object.actor==='kael'?worldText('talk.route'):status.confirmLabel;
  hud.show(title,body,[...(object.merchant==='lorn'?[{label:'装备强化',action:'counter:forge'},{label:'强化石合成',action:'counter:materials'}]:SHOP_SERVICES[object.merchant??'']?.gems?[{label:'宝石加工',action:'counter:gems'}]:[]),{label:object.merchant==='supplies'?'购买药水与护具':choice,action:'interaction-confirm:'+object.id},{label:worldText(merchant?'talk.noThanks':'talk.later'),action:'close'}],false,conversationPanel);return;
 }
 if(menu==='hunting'){
  const ids=Object.keys(AREAS).filter(id=>HUNTING_GROUNDS[id]?.packs.length);
  if(!ids.length){
   hud.show('出发狩猎','沿途尚未开放猎区。可以从旅途日志查看当前任务。',[{label:encounterText('ui.taskPanel'),action:'journey'},{back:true,label:'返回旅途',action:'close'}]);return;
  }
  hud.showList('出发狩猎',`同群小怪在最近一次击杀至少 ${HUNT_RESPAWN_SECONDS/60} 分钟后补刷，须离刷新点至少 ${HUNT_RESPAWN_DISTANCE} 米。`,ids.map(id=>({label:`${getArea(id).name} · Lv${HUNTING_GROUNDS[id].level}`,detail:`${id} · ${HUNTING_GROUNDS[id].packs.flat().length}只游荡怪 · 点击查看路线`,action:'journey-map:'+id})),[{label:encounterText('ui.taskPanel'),action:'journey'},{label:'战役见闻',action:'campaign-log'},{back:true,label:'返回旅途',action:'close'}],0,{management:true});return;
 }
 if(menu==='campaign-log'){const scenes=CAMPAIGN_SCENES.filter(d=>s.receipts[`campaign:seen:${d.id}`]);hud.showList(ct('ui.logTitle'),ct('ui.logDescription'),scenes.map(d=>({label:ct(d.title),detail:ct('ui.chapter',{chapter:d.chapter,area:getArea(d.area).name}),action:'campaign-log:'+d.id})),[{label:encounterText('ui.taskPanel'),action:'journey'},{label:ct('ui.return'),action:'close'}]);return;}
 if(menu.startsWith('campaign-log:')){const d=campaignScene(menu.slice(13));if(d&&s.receipts[`campaign:seen:${d.id}`])hud.show(ct(d.title),d.beats.map(b=>`${game.heroText(ct(b.speaker))}: ${game.heroText(ct(b.text))}`).join('\n\n'),[{back:true,label:ct('ui.logIndex'),action:'campaign-log'},{label:ct('ui.return'),action:'close'}]);return;}
 if(menu==='journey-finish'){hud.show(BUILD_PROFILE.name==='release'?'前两章战役完成':encounterText('ui.riverTitle'),encounterText(BUILD_PROFILE.name==='release'?'ui.finishDescription':'ui.riverFinish'),[{label:encounterText('ui.tab.side'),action:'journey-tasks:side'},{label:taskPanelText('tab.chapters'),action:'journey-tasks:chapters'},{label:'继续探索',action:'close'}]);return;}
 if(menu.startsWith('journey')){renderJourney(hud,game,menu);return;}
 if(menu==='map'){hud.atlas(game,visited);return;}
 if(menu==='navigation'){
  const area=getArea(s.area),p=s.player,metres=(q:{x:number;z:number})=>Math.ceil(Math.hypot(p.x-q.x,p.z-q.z));
  const rows=[...area.objects.filter(o=>!isArtifactClue(o)&&game.interactionVisible(o)&&(o.action!=='journey_task'||game.journey.currentTask()?.id===o.eventId&&game.journey.currentTask()?.goal==='observe')).map(o=>({label:o.label,detail:`${metres(o)}米 · 抵达后自动打开交互`,action:'auto:object:'+o.id})),...area.exits.map(e=>({label:e.label,detail:game.exitRequirement(e)??`${metres(e)}米 · 自动步行并通过出口`,action:'auto:exit:'+e.id,disabled:!!game.exitRequirement(e)}))];
  hud.showList('前往场景目标','移动可随时接管，抵达目标后自动打开交互。',rows,[{label:tradingText('title'),action:'services'},{label:'打开地图',action:'map'},{back:true,label:'返回旅途',action:'close'}],hud.touchTargetSize,{placement:'left',width:sys.isMobile?620:500,quiet:true,management:true});return;
 }
 if(menu==='checks'){renderCombatPanel(hud,game,'skills');return;}
 if(menu==='attributes'){renderCharacterStats(hud,game);return;}
 if(menu==='profession'){renderProfessionPanel(hud,game);return;}
 if(menu==='allocation:attributes'||menu==='allocation:skills'){renderAllocationPanel(hud,game,menu==='allocation:skills'?'skills':'attributes');return;}
 if(menu==='appearance'){renderAppearancePanel(hud,game);return;}
 if(menu==='exploration-skills'){
  const descriptions:Record<SkillId,string>={
   insight:'读懂人物的言外之意，判断其动机与隐瞒。',
   persuasion:'比对抄件、证词与记录，找出可以被现场验证的矛盾。',
   investigation:'仔细寻找文字、机关与遗物留下的线索。',
   sleight:'用灵巧的双手处理锁具、诱片和精密装置。',
   athletics:'凭借力量与身体控制，应对攀爬、推移和障碍。',
  };
  const actions=Object.values(descriptions);
  hud.show('探索手段',actions.join('\n\n'),[{label:'机遇记录',action:'check-history'},{back:true,label:'返回技能',action:'checks'}],false,{management:true});return;
 }
 if(menu==='equipment-catalog'&&BUILD_PROFILE.quickVerification){renderEquipmentGallery(hud,game);return;}
 if(menu==='check-history'){
  const entries=Object.entries(s.dice.records),gears=Object.entries(s.dice.gear??{});if(!entries.length&&!gears.length){hud.show('机遇记录','这里记录探索行动与装备获得情况。调查机关和线索后，可以在这里回顾发现。获得装备后直接入袋，可在背包查看说明与基础属性，随机属性在强化中追加。',[{back:true,label:'探索手段',action:'exploration-skills'}],false,{management:true});return;}
  const rows=entries.map(([id,r])=>({label:SKILL_CHECKS[id].title,detail:r.committed?'已记录':'待确认',action:'check-log:'+id}));
  rows.push(...gears.map(([id])=>({label:`获得装备 · ${EQUIPMENT[id].name}`,detail:`${EQUIPMENT[id].quality} · 已入袋 · 已记录`,action:'check-log:gear:'+id})));
  hud.showList('机遇记录',`余烬 ${s.dice.inspiration}/4 · 探索行动与装备获得记录`,rows,[{back:true,label:'探索手段',action:'exploration-skills'}],0,{management:true});return;
 }
 if(menu.startsWith('check-log:gear:')){const id=menu.slice(15),r=s.dice.gear?.[id];if(r){const body=`获得记录 · ${EQUIPMENT[id].quality}\n${EQUIPMENT[id].description}\n\n装备已入袋，无需逐件确认。可在背包查看属性，随机属性在装备强化中追加。`;hud.show(EQUIPMENT[id].name,body,[{back:true,label:'返回记录',action:'check-history'},{label:'背包',action:'inventory'}],false,{management:true});return;}}
 if(menu.startsWith('check-log:')){const id=menu.slice(10),r=s.dice.records[id],d=SKILL_CHECKS[id];if(r&&d){const roll=r.rolls[r.rolls.length-1];hud.show(d.title,roll.success?d.successText:d.failureText,[{back:true,label:'返回记录',action:'check-history'},{label:'返回旅途',action:'close'}],false,{management:true});return;}}
 if(menu==='inventory'||menu==='equipment'){renderEquipmentPanel(hud,game);return;}
 if(menu==='inventory-materials'||menu==='inventory-supplies'){renderBackpackStock(hud,game,menu==='inventory-materials');return;}
 if(renderEquipmentDismantling(hud,game,menu))return;
 if(renderGemPanel(hud,game,menu))return;
 if(renderForging(hud,game,menu))return;
 if(renderShopPanel(hud,game,menu,merchantId))return;
 if(menu==='help'){
  hud.showList(guideText.help,'',topics.map(t=>({label:t.name,detail:t.summary,action:'help:'+t.id})),
   [{back:true,label:'返回旅途',action:'close'}],hud.touchTargetSize,{management:true});return;
 }
 if(menu.startsWith('help:')){
  const topic=topics.find(t=>t.id===menu.slice(5));
  if(topic){
   const body=[topic.intro.replace('\n',''),...topic.facts.map(([title,body])=>title+'　'+body),guideDetails(topic.id)].join('\n\n');
   const link=topic.id==='combat'?{label:'战斗技能',action:'checks'}:topic.id==='pets'?spiritGuideRow(s.spirits):undefined;
   const width=sys.isMobile?480*hud.touchTargetSize/48:700;
   hud.show(topic.name,body,[...(link?[link]:[]),{back:true,label:guideText.index,action:'help'}],false,{management:true,width});return;
  }
 }
 if(menu==='settings'){
  const {musicLabel='背景音乐：开',combatAudioEnabled=true}=audio;
  const musicState=musicLabel.replace(/^背景音乐[：:]\s*/,''),musicFailed=musicState!=='开'&&musicState!=='关',tab=hud.settingsTab;
  const names:MenuRow={label:'技能名称',detail:'',skin:'menu-skillnames-v5',action:'toggle-skill-names',value:hud.skillNamesVisible?'开':'关',selected:hud.skillNamesVisible,toggle:true};
  const rows:MenuRow[]=tab==='audio'?[
   {label:'背景音乐',detail:musicFailed?musicState:'',skin:'menu-music-v5',action:'toggle-music',value:musicFailed?'重试':musicState,selected:musicState==='开',toggle:!musicFailed},
   {label:'战斗音效',detail:'',skin:'menu-skillnames-v5',action:'toggle-combat-audio',value:combatAudioEnabled?'开':'关',selected:combatAudioEnabled,toggle:true},
   {label:'减少动态',detail:'',skin:'menu-motion-v5',action:'toggle-impact-motion',value:hud.reducedMotion?'开':'关',selected:hud.reducedMotion,toggle:true},
  ]:tab==='controls'?[
   {label:'技能瞄准',detail:hud.skillAimMode==='auto'?'轻点锁敌 · 拖动手动':'拖动选点 · 松开释放',action:'toggle-skill-aim',value:hud.skillAimMode==='auto'?'自动':'手动',selected:hud.skillAimMode==='auto'},
   {label:guideText.entry,detail:guideText.entryDetail,action:'help'},names,{label:'技能与加点',detail:'固定技能与职业强化',action:'checks'},
  ]:[
   ...(Object.keys(s.pets.roster).length&&game.pets.view().enabled?[{label:petUiText('title'),detail:petUiText('index.description'),action:'pets'}]:[]),
   ...(BUILD_PROFILE.quickVerification?[{label:'快速验证',detail:'护送路线与进度验证',action:'quick'}]:[]),
   {label:encounterText('ui.taskPanel'),detail:getArea(s.area).name,action:'journey'},
   ...(!game.developmentTools.enabled?[{label:redemptionText('entry'),detail:redemptionText('entry.detail'),action:'redemption'}]:[]),
   {label:tradingText('title'),detail:tradingText('hint'),action:'services'},
   {label:ct('ui.language'),detail:'',action:'toggle-story-locale',value:currentLocale()==='en'?'EN':'中文'},
   {label:'暂停与旅途',detail:`${saved} · v${BUILD_INFO.version}`,action:'pause'},
   ...(BUILD_PROFILE.trainingRange?[{label:trainingText('title'),detail:trainingText('entryDetail'),action:'training:enter'}]:[]),
   ...(skillEffectDebug?[{label:'技能效果调试',detail:'1—5级技能预览',action:'skill-effect-debug'}]:[]),
  ];
  hud.showList('设置','',rows,[{label:startText('menu'),action:'title'},{label:'检查点补给',action:'rest'},{back:true,label:'返回旅途',action:'close'}],hud.touchTargetSize,{
   placement:'right',width:sys.isMobile?UI_SETTINGS_REFERENCE.mobileWidth*hud.touchTargetSize/48:400,rightInset:sys.isMobile?144*hud.touchTargetSize/48:120,keepCenterClear:true,centeredTitle:true,quiet:false,crest:true,variant:'settings',
   tabs:[{label:'音画',action:'settings-tab:audio',selected:tab==='audio'},{label:'操作',action:'settings-tab:controls',selected:tab==='controls'},{label:'旅途',action:'settings-tab:journey',selected:tab==='journey'}],
  });return;
 }
 if(menu==='complete'){hud.show('破晓之战 · 终局','黑冠之战已结束，你在终局留下的选择与同伴的去向已记录。\n\n可以继续回访各地，寻找尚未发现的隐匣，完成支线并收集装备。',[{label:'继续探索',action:'close'},{label:'旅途地图',action:'map'}]);return;}
 const records=game.bountyLedger().records;
 const summary=autoText('bounty.summary',{n:records.length,gold:records.reduce((amount,b)=>amount+bountyRoll(s.seed,b,b.outcome).gold,0)});
 if(menu==='bounty-report'){
  hud.journal(game,visited,{mode:'journal',reportOnly:true});return;
 }
 hud.showList(game.developmentTools.enabled?'旅途暂停 · 验证中':'旅途暂停',`${getArea(s.area).name}\n${saved} · v${BUILD_INFO.version}${guestTest?'\n游客测试 · 仅本机存档，无云端同步':''}`,[
  ...(updateReady?[{label:'安装已下载更新',detail:'',action:'update:show'}]:[]),
  ...(BUILD_PROFILE.quickVerification?[{label:'快速验证',detail:'护送路线与进度验证',action:'quick'}]:[]),
  {label:startText('menu'),detail:startText('menu.detail'),action:'title'},
  {label:encounterText('ui.taskPanel'),detail:game.objective(),action:'journey'},
  ...(Object.keys(s.pets.roster).length&&game.pets.view().enabled?[{label:petUiText('title'),detail:petUiText('index.description'),action:'pets'}]:[]),
  {label:tradingText('title'),detail:'装备、补给、宝石与培养',action:'services'},
  ...(s.progression.level>=BOUNTY_LEVEL?[{label:autoText('bounty.report'),detail:summary,action:'bounty-report'}]:[]),
  {label:'检查点休整',detail:'',action:'rest'},
  {label:'游戏设置',detail:'音乐、战斗音效、动态与操作',action:'settings'},
  {label:guideText.help,detail:'',action:'help'},
  ...(BUILD_PROFILE.trainingRange?[{label:trainingText('title'),detail:trainingText('entryDetail'),action:'training:enter'}]:[]),
   ...(skillEffectDebug?[{label:'技能效果调试',detail:'1—5级技能预览',action:'skill-effect-debug'}]:[]),
  game.developmentTools.enabled?{label:'返回原旅程',detail:'保留本次验证进度',action:'quick-return'}:{label:startText('restart'),detail:startText('restart.detail'),action:'new'},
 ],[{label:'继续旅途',action:'close'}],hud.touchTargetSize,{placement:'right',management:true,width:sys.isMobile?620:500});
}
