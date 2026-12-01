import {remaining} from './model.js';
export function renderPointModeWarning(division,mode){
 if(!division||mode!=='points'||remaining(division).length>3)return '';
 return '<aside class="point-mode-warning" role="note"><strong>⚠ ポイントのみの探索では、実際の進出可否と異なる場合があります</strong><p>残り3試合以下です。バトル・ラウンド得失を無視し、同ポイントの順位確率を均等配分しています。得失により進出できないチームにも、進出確率が表示されることがあります。条件も得失による有利・不利を反映しません。進出可否を詳しく確認するには、順位判定を「バトルまで」または「ラウンドまで」に切り替えて再計算してください。</p></aside>';
}
