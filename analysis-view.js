/* One shared data source and login; a separate entry point for detailed analysis. */
if(new URLSearchParams(location.search).get('view')==='analysis'){
 document.documentElement.classList.add('detailed-analysis');
 document.title='Utgiftsanalys · Vår vardag';
 const activate=()=>{if(!unlocked)return;goTab('kvitton');document.querySelector('#tab-kvitton .page-heading').textContent='Detaljerad utgiftsanalys';if(!document.getElementById('analysis-back'))document.querySelector('#tab-kvitton .page-heading').insertAdjacentHTML('beforebegin','<p id="analysis-back"><a href="./">← Till vardagsappen</a></p>');};
 const beforeAnalysisReceipts=loadReceipts;
 loadReceipts=async function(){await beforeAnalysisReceipts();activate();};
 new MutationObserver(activate).observe(document.getElementById('pin-screen'),{attributes:true,attributeFilter:['style']});
 activate();
}
