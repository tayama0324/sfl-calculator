const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const percent=(n,d)=>{const v=(BigInt(n)*10000n+BigInt(d)/2n)/BigInt(d);if(BigInt(n)>0n&&v===0n)return '&lt;0.01%';if(BigInt(n)<BigInt(d)&&v===10000n)return '&gt;99.99%';return `${v/100n}.${String(v%100n).padStart(2,'0')}%`;};
const probability=(lo,hi,d)=>BigInt(lo)===BigInt(hi)?percent(lo,d):`${percent(lo,d)}〜${percent(hi,d)}`;
const count=n=>BigInt(n).toLocaleString();
const counts=(lo,hi)=>lo===hi?count(lo):`${count(lo)}〜${count(hi)}`;
const ratio=(n,d)=>Number(BigInt(n)*1000000n/BigInt(d))/1000000;
const goals=['1位通過','2位以内','PO進出'];
function goalCells(b,den){return goals.map((_,i)=>`<td>${probability(b.goalLower[i],b.goalUpper[i],den)}</td>`).join('');}
function probabilityView(s){
 const bucket=b=>({...b,rankLower:b.rankProbability,rankUpper:b.rankProbability,goalLower:b.goalProbability,goalUpper:b.goalProbability});
 return {...s,total:bucket(s.total),scores:s.scores.map(bucket),matches:s.matches.map(m=>({...m,scores:m.scores.map(bucket)}))};
}
export function renderTeamDistribution(s){
 if(!s)return '';
 s=probabilityView(s);
 const total=s.total,den=s.denominator,peak=s.scores.reduce((m,row)=>row.rankUpper.reduce((m,n)=>BigInt(n)>m?BigInt(n):m,m),1n);
 return `<section class="team-distribution" aria-label="最終順位と最終得点の確率"><div class="team-goal-probabilities">${goals.map((label,i)=>`<div><span>${label}</span><strong>${probability(total.goalLower[i],total.goalUpper[i],den)}</strong></div>`).join('')}</div><h3>最終順位の分布</h3><div class="team-rank-distribution">${Array.from({length:6},(_,i)=>`<div><b>${i+1}位</b><span>${probability(total.rankLower[i],total.rankUpper[i],den)}</span><div class="team-rank-track" aria-hidden="true"><i style="width:${ratio(total.rankLower[i],den)*100}%"></i><em style="left:${ratio(total.rankLower[i],den)*100}%;width:${ratio(BigInt(total.rankUpper[i])-BigInt(total.rankLower[i]),den)*100}%"></em></div></div>`).join('')}</div><h3>最終得点 × 順位</h3><div class="scroll-table"><table class="team-heatmap" aria-label="最終得点と順位の同時確率"><thead><tr><th>最終得点</th>${Array.from({length:6},(_,i)=>`<th>${i+1}位</th>`).join('')}<th>得点の確率</th></tr></thead><tbody>${s.scores.map(row=>`<tr><th scope="row">${row.points}点</th>${row.rankLower.map((lo,i)=>{const hi=row.rankUpper[i],text=probability(lo,hi,den);return `<td style="--heat:${(.04+ratio(hi,peak)*.55).toFixed(4)}" title="${row.points}点・${i+1}位で終わる確率：${text}">${BigInt(hi)===0n?'—':text}</td>`;}).join('')}<td>${percent(row.mass,den)}</td></tr>`).join('')}</tbody></table></div><details class="team-score-details" id="team-score-details"><summary>得点別の進出確率・パターン数</summary><div class="scroll-table"><table aria-label="最終得点ごとの条件付き進出確率"><thead><tr><th>最終得点</th><th>得点の確率</th>${goals.map(g=>`<th>${g}</th>`).join('')}<th>パターン数</th></tr></thead><tbody>${s.scores.map(row=>`<tr><th>${row.points}点</th><td>${percent(row.mass,den)}</td>${goalCells(row,row.mass)}<td>${count(row.patterns)}</td></tr>`).join('')}</tbody></table></div><p>進出確率は、その最終得点で終わった場合の条件付き確率です。</p><div class="scroll-table"><table aria-label="最終順位ごとのパターン数"><thead><tr><th>最終順位</th><th>順位確定のパターン数</th><th>同点を含む可能なパターン数</th></tr></thead><tbody>${Array.from({length:6},(_,i)=>`<tr><th>${i+1}位</th><td>${count(total.rankPatternsLower[i])}</td><td>${count(total.rankPatternsUpper[i])}</td></tr>`).join('')}</tbody></table></div><details class="team-joint-patterns"><summary>得点×順位のパターン数</summary><div class="scroll-table"><table aria-label="最終得点と順位のパターン数"><thead><tr><th>最終得点</th>${Array.from({length:6},(_,i)=>`<th>${i+1}位</th>`).join('')}</tr></thead><tbody>${s.scores.map(row=>`<tr><th>${row.points}点</th>${row.rankPatternsLower.map((lo,i)=>`<td>${counts(lo,row.rankPatternsUpper[i])}</td>`).join('')}</tr>`).join('')}</tbody></table></div><p>各セルは順位確定の数〜同点を含む可能な数です。</p></details><p>全${count(total.patterns)}通り。${s.mode==='points'?'パターンは残り試合のポイントスコアの組み合わせを数えます。':'パターンは残り試合のポイント・バトル得失'+(s.mode==='rounds'?'・ラウンド得失':'')+'の組み合わせを数えます。プレイヤー単位の試合経過の数ではありません。'}同点を含むパターンは複数順位に重複するため、順位別の数は合計できません。</p></details><details class="team-summary-help"><summary>分布・確率の読み方</summary><p>ヒートマップは「その最終得点と順位で終わる」同時確率です。濃い色ほど確率が高く、右端は最終得点そのものの確率です。順位判定が同点のチーム間では順位確率を均等配分します。未計算の得失による有利・不利は反映しない推定です。必要条件・十分条件の判定では、同点の順位は未確定として扱います。確率には各スコア・得失状態のモデル上の重みを反映します。パターン数の割合とは一致しません。入力済みの将来の仮定を適用した結果です。</p></details></section>`;
}
export function renderMatchImpacts(s,d){
 if(!s)return '';
 s=probabilityView(s);
 const name=i=>esc(d.teams[i].shortName);
 return `<details class="team-match-impacts" id="team-match-impacts"><summary>試合結果による変化</summary><p>各行は、そのスコアだった場合の進出確率です。他の試合には現在の仮定を適用します。括弧内は、今回の計算全体の進出確率からの差（ポイント）です。確定条件や因果関係を意味するものではありません。</p>${s.matches.length?s.matches.map(m=>{const fixture=d.fixtures.find(f=>f.id===m.matchId);return `<section><h3>第${fixture.round}節 ${name(m.home)} vs. ${name(m.away)}</h3><div class="scroll-table"><table aria-label="${name(m.home)}対${name(m.away)}のスコア別進出確率"><thead><tr><th>スコア<br>${name(m.home)} – ${name(m.away)}</th><th>スコアの確率</th>${goals.map(g=>`<th>${g}</th>`).join('')}</tr></thead><tbody>${m.scores.map(row=>`<tr><th>${row.homePoints} – ${row.awayPoints}</th><td>${percent(row.mass,s.denominator)}</td>${goals.map((_,i)=>{
   const low=ratio(row.goalLower[i],row.mass)-ratio(s.total.goalUpper[i],s.denominator),high=ratio(row.goalUpper[i],row.mass)-ratio(s.total.goalLower[i],s.denominator);
   const delta=n=>`${n>0?'+':''}${(n*100).toFixed(2)}`;
   return `<td>${probability(row.goalLower[i],row.goalUpper[i],row.mass)}<small class="team-probability-delta">(${Math.abs(high-low)<.0000001?delta(low):`${delta(low)}〜${delta(high)}`})</small></td>`;
 }).join('')}</tr>`).join('')}</tbody></table></div></section>`;}).join(''):'<p>残り試合はありません。</p>'}</details>`;
}
export {percent as formatTeamPercent};
