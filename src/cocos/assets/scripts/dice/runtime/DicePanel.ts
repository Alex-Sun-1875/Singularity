import type {Hud} from '../../app/Hud';
import type {DiceView} from '../../progression/common/SkillChecks';
import type {MenuChoice} from '../../shared/ui/MenuPanel';

/** Existing exploration actions and saved, unfinished checks use the normal
 * interaction sheet. Reward reveals have their own D20RollPanel. */
export class DicePanel {
 private current:DiceView|null=null;
 private width=0;
 private height=0;
 constructor(private readonly hud:Hud){}
 private readonly release=()=>{this.current=null;this.hud.modalDisposers.delete(this.release);};
 show(view:DiceView){
  const buttons:MenuChoice[]=[];
  if(!view.roll){
   if(view.canCancel)buttons.push({label:'暂且离开',action:'dice:cancel',back:true});
   if(view.help)buttons.push({label:(view.help.enabled?'已采用':'采用线索')+' · '+view.help.label,action:'dice:help'});
   buttons.push({label:view.id==='undercity-disarm'?'拆除机关':view.id==='inn-lockbox'?'打开铜簧匣':'继续调查',action:'dice:roll',primary:true});
  }else{
   if(view.canReroll)buttons.push({label:'再试一次（消耗 1 余烬）',action:'dice:reroll'});
   buttons.push({label:'继续',action:'dice:continue',primary:true});
  }
  const body=view.roll?(view.roll.success?view.successText:view.failureText):view.prompt;
  this.hud.show(view.title,body,buttons,false,{width:760,dismissOnBackdrop:false});
  this.current=view;this.width=this.hud.width;this.height=this.hud.height;
  this.hud.modalDisposers.add(this.release);
 }
 update(){
  if(this.current&&(this.width!==this.hud.width||this.height!==this.hud.height))this.show(this.current);
 }
 clear(){if(this.current)this.hud.clearModal();}
}
