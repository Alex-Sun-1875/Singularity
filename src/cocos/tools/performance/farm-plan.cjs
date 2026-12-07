const plans={
 smoke:{seconds:60,repeats:1},
 routine:{seconds:300,repeats:1},
 regression:{seconds:300,repeats:1},
 'stress-survey':{seconds:120,repeats:1,stress:true},
 stress:{seconds:300,repeats:1,stress:true},
 soak:{seconds:1200,repeats:1},
};

function stressRespawnSeconds(value=process.env.SINGULARITY_PERF_RESPAWN_SECONDS??'5'){
 const seconds=Number(value);
 if(!Number.isFinite(seconds)||seconds<=0)throw Error('Stress respawn seconds must be a positive number');
 return seconds;
}

function farmCaseId({area,control,family,respawnSeconds}){
 return [area,control,respawnSeconds===undefined?'hunt':'stress-hunt',family].join('-');
}

module.exports={plans,stressRespawnSeconds,farmCaseId};
