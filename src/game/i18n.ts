import { BossNameKey, ChessPiece, HudBanner, Language, MatchRule, StretchDanceStyle } from './types';
import { gameStore } from './storage';

const LANG_STORAGE_KEY = 'zerofish_lang_v1';

export function loadLanguage(): Language {
  const saved = gameStore.getRaw(LANG_STORAGE_KEY);
  if (saved === 'zh' || saved === 'en') return saved;
  return 'en';
}

export function saveLanguage(lang: Language): void {
  gameStore.setRaw(LANG_STORAGE_KEY, lang);
}

export interface Translations {
  subtitle: (cleared: number, max: number) => string;
  playLevel: (level: number) => string;
  continueLevel: (level: number) => string;
  dailyChallenge: string;
  dailyDoneToday: string;
  dailyStreakShort: (streak: number) => string;
  endlessMode: string;
  endlessBestWave: (wave: number) => string;
  jumpToLevel: string;
  howToPlay: string;
  pieceModeLabel: string;
  random: string;
  fixed: string;
  paceModeLabel: string;
  relaxed: string;
  normal: string;
  getReadyBanner: (seconds: number) => string;
  reshuffledTitle: string;
  reshuffledDetail: string;
  back: string;
  close: string;
  installApp: string;
  installIOS: string;
  iosInstallTitle: string;
  iosInstallStep1: string;
  iosInstallStep2: string;
  iosInstallStep3: string;
  offlineBadge: string;
  jumpSubtitle: (max: number) => string;
  levelInputLabel: string;
  gridLabel: (cols: number, rows: number) => string;
  randomPieces: string;
  speedLabel: (speed: string) => string;
  startLevel: (level: number) => string;
  rulesCoreTitle: string;
  rulesCoreP1: string;
  rulesCoreDef: string;
  rulesCoreAnd: string;
  rulesCoreStun: string;
  rulesCoreP2: string;
  rulesCoreLives: string;
  rulesCoreP3: string;
  rulesMatchTitle: string;
  rulesMatchP1: string;
  rulesMatchSame: string;
  rulesMatchSum10: string;
  rulesMatchOr: string;
  rulesMatchSum12: string;
  rulesMatchP2: string;
  rulesSonarTitle: string;
  rulesSonarDesc: string;
  rulesSpecialTitle: string;
  rulesPuffer: string;
  rulesDartfish: string;
  rulesJellyfish: string;
  rulesKoi: string;
  rulesBossTitle: string;
  rulesBossDesc: string;
  bossWaveTag: string;
  bossHpLabel: (hp: number, max: number) => string;
  bossScrambleWarning: string;
  rulesChessTitle: string;
  rulesRookName: string;
  rulesRookDesc: string;
  rulesBishopName: string;
  rulesBishopDesc: string;
  rulesKnightName: string;
  rulesKnightDesc: string;
  levelShort: (level: number) => string;
  dailyTag: string;
  waveShort: (wave: number) => string;
  scoreShort: (score: number) => string;
  randomTag: string;
  livesAria: (lives: number, max: number) => string;
  defShort: string;
  fishActive: string;
  tilesLeft: (count: number) => string;
  comboBadge: (combo: number) => string;
  sonarBlast: string;
  sonarReady: string;
  sonarChargeLabel: (pct: number) => string;
  showControls: string;
  hideControls: string;
  hideControlsPaused: string;
  hint: string;
  tacticalView: string;
  cinematicView: string;
  viewShort: string;
  sound: string;
  muted: string;
  muteAria: string;
  unmuteAria: string;
  hapticsOn: string;
  hapticsOff: string;
  hapticsAria: string;
  stretch: string;
  stretchTooltip: string;
  restart: string;
  confirmRestart: string;
  pause: string;
  resume: string;
  menu: string;
  stretchBreakTag: string;
  stretchHeadline: string;
  stretchResume: string;
  nextDance: string;
  muteDanceAria: string;
  unmuteDanceAria: string;
  pausedTitle: string;
  pausedSummary: (level: number, tiles: number, def: number) => string;
  pausedDailySummary: (dateKey: string, tiles: number, def: number) => string;
  pausedEndlessSummary: (wave: number, score: number, def: number) => string;
  resumeGame: string;
  restartLevel: string;
  levelSelect: string;
  levelClearedTag: (level: number) => string;
  dailyClearedTag: (dateKey: string) => string;
  victoryTitle: string;
  dailyVictoryTitle: string;
  finalDef: string;
  livesLeft: string;
  dailyStreakLabel: string;
  time: string;
  nextLevel: (level: number) => string;
  replay: string;
  replayDaily: string;
  levels: string;
  coreBreachedTag: (level: number) => string;
  dailyBreachedTag: (dateKey: string) => string;
  endlessOverTag: (wave: number) => string;
  gameOverTitle: string;
  endlessOverTitle: string;
  wavesCleared: string;
  finalScore: string;
  totalScoreLabel: string;
  bestRunLabel: string;
  bestWave: string;
  gameOverDescBefore: string;
  gameOverDescAfter: string;
  retryLevel: (level: number) => string;
  retryDaily: string;
  playEndlessAgain: string;
  selectLevel: string;
  webglTitle: string;
  webglDesc: string;
  reloadGame: string;
  stretchPrompts: string[];
}

const EN: Translations = {
  subtitle: (cleared, max) => `Reef Puzzle Defense · ${cleared}/${max} Cleared`,
  playLevel: (level) => `Play Level ${level}`,
  continueLevel: (level) => `Continue Level ${level}`,
  dailyChallenge: 'Daily Challenge',
  dailyDoneToday: 'Cleared Today',
  dailyStreakShort: (streak) => `${streak}d streak`,
  endlessMode: 'Endless Survival',
  endlessBestWave: (wave) => `Best Wave ${wave}`,
  jumpToLevel: 'Jump to Level',
  howToPlay: 'How to Play',
  pieceModeLabel: 'Chess piece',
  random: 'Random',
  fixed: 'Fixed',
  paceModeLabel: 'Pace',
  relaxed: 'Relaxed',
  normal: 'Normal',
  getReadyBanner: (seconds) => `Get Ready · ${seconds}s`,
  reshuffledTitle: 'Board Reshuffled!',
  reshuffledDetail: 'No moves were left',
  back: 'Back',
  close: 'Got It',
  installApp: 'Install App',
  installIOS: 'Add to Home',
  iosInstallTitle: 'Install ZeroFish on iPhone/iPad',
  iosInstallStep1: 'Tap the Share button in Safari at the bottom of your screen.',
  iosInstallStep2: 'Scroll down and tap "Add to Home Screen".',
  iosInstallStep3: 'Tap "Add" to launch ZeroFish full-screen offline anytime.',
  offlineBadge: 'Offline Mode — Ready to Play',
  jumpSubtitle: (max) => `Enter any level number from 1 to ${max}.`,
  levelInputLabel: 'Level number (1 to 999)',
  gridLabel: (cols, rows) => `${cols}×${rows} grid`,
  randomPieces: 'Random pieces',
  speedLabel: (speed) => `Speed ${speed}`,
  startLevel: (level) => `Start Level ${level}`,
  rulesCoreTitle: 'Defend the Oceanic Core',
  rulesCoreP1: 'Fish swim in waves toward your core. Each correct match grants ',
  rulesCoreDef: '+1 DEF (unlimited)',
  rulesCoreAnd: ' and ',
  rulesCoreStun: 'stuns all fish for 4 seconds',
  rulesCoreP2: '. Unstunned fish reduce DEF by 1, or reduce your ',
  rulesCoreLives: '3 Lives',
  rulesCoreP3: ' when DEF is 0.',
  rulesMatchTitle: 'Matching Instructions',
  rulesMatchP1: "Match pairs according to the level's rule: ",
  rulesMatchSame: 'Same Pair',
  rulesMatchSum10: 'Sum to 10',
  rulesMatchOr: ', or ',
  rulesMatchSum12: 'Sum to 12',
  rulesMatchP2: '. Clear all tiles to win. If no legal moves remain, the board reshuffles automatically.',
  rulesSonarTitle: 'Combo Meter & Sonar Blast',
  rulesSonarDesc:
    'Match pairs within 6 seconds to chain combos and charge Sonar Blast faster. At 100%, tap Sonar Blast (or press Space) to auto-clear a pair, knock all fish back, and stun them for 4 seconds.',
  rulesSpecialTitle: 'Special Reef Creatures',
  rulesPuffer: 'Spiky Puffer: Slow armored tank that drains 2 DEF on impact.',
  rulesDartfish: 'Neon Dartfish: Glowing cyan sprinter swimming 1.5× faster.',
  rulesJellyfish: 'Moon Jellyfish: Stun-resistant medusa stunned for only 2s.',
  rulesKoi: 'Golden Koi: Bonus fish—stun it to burst for +2 DEF & +25% Sonar.',
  rulesBossTitle: 'Boss Waves (Every 10 Levels / 5 Endless Waves)',
  rulesBossDesc:
    'A giant Reef Boss arrives with its own HP bar. Every match blasts it for 1 HP (Sonar Blast deals 2 HP). Watch its glowing lure—it periodically scrambles your chess piece and rams for 2 DEF.',
  bossWaveTag: 'Boss Wave',
  bossHpLabel: (hp, max) => `HP ${hp}/${max}`,
  bossScrambleWarning: 'Scrambling…',
  rulesChessTitle: 'Chess Movement Rules',
  rulesRookName: 'Rook:',
  rulesRookDesc: 'Straight horizontal or vertical line (unblocked).',
  rulesBishopName: 'Bishop:',
  rulesBishopDesc: 'Diagonal line (unblocked).',
  rulesKnightName: 'Knight:',
  rulesKnightDesc: 'L-shape (2+1 squares), jumps over tiles.',
  levelShort: (level) => `LV ${String(level).padStart(3, '0')}`,
  dailyTag: 'DAILY',
  waveShort: (wave) => `WAVE ${wave}`,
  scoreShort: (score) => `${score.toLocaleString()} pts`,
  randomTag: '· Random',
  livesAria: (lives, max) => `Lives: ${lives} of ${max}`,
  defShort: 'DEF',
  fishActive: 'Active',
  tilesLeft: (count) => `${count} left`,
  comboBadge: (combo) => `×${combo} COMBO`,
  sonarBlast: 'Sonar Blast',
  sonarReady: 'SONAR READY',
  sonarChargeLabel: (pct) => `Sonar ${pct}%`,
  showControls: 'Controls',
  hideControls: 'Hide Controls',
  hideControlsPaused: 'Paused · Hide Controls',
  hint: 'Hint',
  tacticalView: 'Tactical View',
  cinematicView: 'Cinematic View',
  viewShort: 'View',
  sound: 'Sound',
  muted: 'Muted',
  muteAria: 'Mute audio',
  unmuteAria: 'Unmute audio',
  hapticsOn: 'Haptics',
  hapticsOff: 'No Buzz',
  hapticsAria: 'Toggle vibration haptics',
  stretch: 'Stretch',
  stretchTooltip: 'Take a stretch break with dancing fish (auto-reminds every 15 min)',
  restart: 'Restart',
  confirmRestart: 'Confirm?',
  pause: 'Pause',
  resume: 'Resume',
  menu: 'Menu',
  stretchBreakTag: 'STRETCH BREAK',
  stretchHeadline: 'Time to Stand Up & Stretch!',
  stretchResume: "I'm Stretched — Resume",
  nextDance: 'Next Dance',
  muteDanceAria: 'Mute dance music',
  unmuteDanceAria: 'Unmute dance music',
  pausedTitle: 'Paused',
  pausedSummary: (level, tiles, def) => `Level ${level} · ${tiles} tiles remaining · DEF ${def}`,
  pausedDailySummary: (dateKey, tiles, def) => `Daily ${dateKey} · ${tiles} tiles left · DEF ${def}`,
  pausedEndlessSummary: (wave, score, def) => `Wave ${wave} · ${score.toLocaleString()} pts · DEF ${def}`,
  resumeGame: 'Resume Game',
  restartLevel: 'Restart',
  levelSelect: 'Main Menu',
  levelClearedTag: (level) => `LEVEL ${String(level).padStart(3, '0')} CLEARED`,
  dailyClearedTag: (dateKey) => `DAILY CHALLENGE · ${dateKey}`,
  victoryTitle: 'Oceanic Core Defended',
  dailyVictoryTitle: 'Daily Reef Cleared!',
  finalDef: 'Final DEF',
  livesLeft: 'Lives Left',
  dailyStreakLabel: 'Daily Streak',
  time: 'Time',
  nextLevel: (level) => `Next Level (${level})`,
  replay: 'Replay',
  replayDaily: 'Replay Daily',
  levels: 'Menu',
  coreBreachedTag: (level) => `LEVEL ${String(level).padStart(3, '0')} · CORE BREACHED`,
  dailyBreachedTag: (dateKey) => `DAILY ${dateKey} · CORE BREACHED`,
  endlessOverTag: (wave) => `ENDLESS SURVIVAL · REACHED WAVE ${wave}`,
  gameOverTitle: 'Game Over',
  endlessOverTitle: 'Wave Run Ended',
  wavesCleared: 'Waves Cleared',
  finalScore: 'Score',
  totalScoreLabel: 'Total Score',
  bestRunLabel: 'Best Run',
  bestWave: 'Best Waves',
  gameOverDescBefore: 'The fish wave overwhelmed your Oceanic Core with ',
  gameOverDescAfter: ' tiles remaining.',
  retryLevel: (level) => `Retry Level ${level}`,
  retryDaily: 'Retry Daily Challenge',
  playEndlessAgain: 'Run Endless Again',
  selectLevel: 'Main Menu',
  webglTitle: 'Graphics Context Paused',
  webglDesc: 'WebGL rendering was interrupted by your browser. Reload the page to restore the 3D ocean scene.',
  reloadGame: 'Reload Game',
  stretchPrompts: [
    'Stand up, reach both arms toward the ocean surface, and roll your shoulders back!',
    'Shake out your hands and wrists, then stretch your arms wide like a manta ray!',
    'Stand tall, take three slow deep breaths, and gently tilt your neck side to side!',
    'Step back from the screen, stretch your calves, and twist gently at the waist!',
    'Look at something 20 feet away for 20 seconds while rolling your shoulders loose!',
  ],
};

const ZH: Translations = {
  subtitle: (cleared, max) => `深海数字棋防守 · 已通关 ${cleared}/${max}`,
  playLevel: (level) => `开始第 ${level} 关`,
  continueLevel: (level) => `继续第 ${level} 关`,
  dailyChallenge: '每日挑战',
  dailyDoneToday: '今日已完成',
  dailyStreakShort: (streak) => `连胜 ${streak} 天`,
  endlessMode: '无尽波次',
  endlessBestWave: (wave) => `最高第 ${wave} 波`,
  jumpToLevel: '跳转关卡',
  howToPlay: '玩法说明',
  pieceModeLabel: '棋子',
  random: '随机',
  fixed: '固定',
  paceModeLabel: '节奏',
  relaxed: '轻松',
  normal: '标准',
  getReadyBanner: (seconds) => `准备开始 · ${seconds} 秒`,
  reshuffledTitle: '棋盘已重排！',
  reshuffledDetail: '没有可用的走法了',
  back: '返回',
  close: '知道了',
  installApp: '安装应用',
  installIOS: '添加到主屏幕',
  iosInstallTitle: '在 iPhone / iPad 上安装 ZeroFish',
  iosInstallStep1: '点击 Safari 底部的「分享」按钮。',
  iosInstallStep2: '向下滑动并选择「添加到主屏幕」。',
  iosInstallStep3: '点击「添加」，随时全屏离线畅玩 ZeroFish。',
  offlineBadge: '离线模式 — 可正常游玩',
  jumpSubtitle: (max) => `输入 1 到 ${max} 之间的任意关卡号。`,
  levelInputLabel: '关卡号（1 到 999）',
  gridLabel: (cols, rows) => `${cols}×${rows} 棋盘`,
  randomPieces: '随机棋子',
  speedLabel: (speed) => `鱼速 ${speed}`,
  startLevel: (level) => `进入第 ${level} 关`,
  rulesCoreTitle: '守卫海洋核心',
  rulesCoreP1: '鱼群会成波游向核心。每次正确消除可获得 ',
  rulesCoreDef: '+1 防御（无上限）',
  rulesCoreAnd: ' 并 ',
  rulesCoreStun: '眩晕所有鱼群 4 秒',
  rulesCoreP2: '。未眩晕的鱼撞击核心时会先消耗 1 点防御，防御为 0 时会扣除 ',
  rulesCoreLives: '3 点生命',
  rulesCoreP3: '。',
  rulesMatchTitle: '消除规则',
  rulesMatchP1: '按当前关卡指令消除配对：',
  rulesMatchSame: '相同数字',
  rulesMatchSum10: '和为 10',
  rulesMatchOr: ' 或 ',
  rulesMatchSum12: '和为 12',
  rulesMatchP2: '。清空棋盘即可通关；若无合法走法，棋盘会自动重排。',
  rulesSonarTitle: '连击槽与声呐冲击波',
  rulesSonarDesc:
    '6 秒内连续消除可叠加连击并加快声呐充能。充能满 100% 时点击「声呐冲击波」（或按空格键），自动消除一对数字、击退全部鱼群并眩晕 4 秒。',
  rulesSpecialTitle: '特殊海洋生物',
  rulesPuffer: '刺甲河豚：游速较慢的重型单位，撞击核心消耗 2 点防御。',
  rulesDartfish: '霓虹飞鱼：发青光的疾速单位，游动速度提升至 1.5 倍。',
  rulesJellyfish: '月光水母：抗眩晕单位，每次消除仅眩晕 2 秒。',
  rulesKoi: '黄金锦鲤：奖励鱼——眩晕它立即爆出 +2 防御与 +25% 声呐充能。',
  rulesBossTitle: '首领波次（每 10 关 / 无尽每 5 波）',
  rulesBossDesc:
    '巨型深海首领携专属血条登场。每次消除可发射能量弹造成 1 点伤害（声呐冲击波造成 2 点伤害并击退）。留意它的诱饵光球——未眩晕时会定期干扰当前棋子走法并重撞核心。',
  bossWaveTag: '首领波次',
  bossHpLabel: (hp, max) => `血量 ${hp}/${max}`,
  bossScrambleWarning: '干扰走法…',
  rulesChessTitle: '国际象棋走法',
  rulesRookName: '车（Rook）：',
  rulesRookDesc: '横向或纵向直线移动，路径不能有阻挡。',
  rulesBishopName: '象（Bishop）：',
  rulesBishopDesc: '沿对角斜线移动，路径不能有阻挡。',
  rulesKnightName: '马（Knight）：',
  rulesKnightDesc: '日字形移动（2+1 格），可以跳过其他方块。',
  levelShort: (level) => `第 ${String(level).padStart(3, '0')} 关`,
  dailyTag: '每日',
  waveShort: (wave) => `第 ${wave} 波`,
  scoreShort: (score) => `${score.toLocaleString()} 分`,
  randomTag: '· 随机',
  livesAria: (lives, max) => `生命值：${lives}/${max}`,
  defShort: '防御',
  fishActive: '游动中',
  tilesLeft: (count) => `剩 ${count} 块`,
  comboBadge: (combo) => `${combo} 连击`,
  sonarBlast: '声呐冲击',
  sonarReady: '声呐就绪',
  sonarChargeLabel: (pct) => `声呐 ${pct}%`,
  showControls: '控制栏',
  hideControls: '隐藏控制栏',
  hideControlsPaused: '已暂停 · 隐藏控制栏',
  hint: '提示',
  tacticalView: '战术视角',
  cinematicView: '电影视角',
  viewShort: '视角',
  sound: '音效',
  muted: '静音',
  muteAria: '静音',
  unmuteAria: '取消静音',
  hapticsOn: '震动',
  hapticsOff: '无震动',
  hapticsAria: '切换触感震动',
  stretch: '拉伸',
  stretchTooltip: '来一段鱼群热舞拉伸休息（连续游玩 15 分钟自动提醒）',
  restart: '重开',
  confirmRestart: '确认重开？',
  pause: '暂停',
  resume: '继续',
  menu: '菜单',
  stretchBreakTag: '拉伸休息',
  stretchHeadline: '起来站一站、伸展一下吧！',
  stretchResume: '拉伸完毕 — 继续游戏',
  nextDance: '换一支舞',
  muteDanceAria: '静音舞曲',
  unmuteDanceAria: '开启舞曲',
  pausedTitle: '游戏已暂停',
  pausedSummary: (level, tiles, def) => `第 ${level} 关 · 剩余 ${tiles} 块 · 防御 ${def}`,
  pausedDailySummary: (dateKey, tiles, def) => `每日挑战 ${dateKey} · 剩余 ${tiles} 块 · 防御 ${def}`,
  pausedEndlessSummary: (wave, score, def) => `第 ${wave} 波 · ${score.toLocaleString()} 分 · 防御 ${def}`,
  resumeGame: '继续游戏',
  restartLevel: '重新开始',
  levelSelect: '返回主菜单',
  levelClearedTag: (level) => `第 ${String(level).padStart(3, '0')} 关通关`,
  dailyClearedTag: (dateKey) => `每日挑战 · ${dateKey}`,
  victoryTitle: '海洋核心守卫成功',
  dailyVictoryTitle: '今日挑战完成！',
  finalDef: '最终防御',
  livesLeft: '剩余生命',
  dailyStreakLabel: '连续天数',
  time: '用时',
  nextLevel: (level) => `下一关 (${level})`,
  replay: '重玩本关',
  replayDaily: '再玩一次',
  levels: '主菜单',
  coreBreachedTag: (level) => `第 ${String(level).padStart(3, '0')} 关 · 核心失守`,
  dailyBreachedTag: (dateKey) => `每日挑战 ${dateKey} · 核心失守`,
  endlessOverTag: (wave) => `无尽波次 · 止步第 ${wave} 波`,
  gameOverTitle: '游戏结束',
  endlessOverTitle: '无尽挑战结束',
  wavesCleared: '通过波次',
  finalScore: '本局得分',
  totalScoreLabel: '累计总分',
  bestRunLabel: '单局最高',
  bestWave: '最高波次',
  gameOverDescBefore: '鱼群突破了海洋核心，棋盘还剩 ',
  gameOverDescAfter: ' 块数字未消除。',
  retryLevel: (level) => `重试第 ${level} 关`,
  retryDaily: '重试每日挑战',
  playEndlessAgain: '再来一局无尽',
  selectLevel: '返回主菜单',
  webglTitle: '图形渲染已暂停',
  webglDesc: '浏览器的 WebGL 渲染暂时中断，请刷新页面以恢复 3D 海洋场景。',
  reloadGame: '重新加载',
  stretchPrompts: [
    '站起身来，双臂向海面高高举起，再向后缓缓转动双肩！',
    '甩一甩手腕和手指，再像魔鬼鱼一样向两侧大大张开双臂！',
    '挺直站立，做三次缓慢的深呼吸，再轻轻向左右活动脖颈！',
    '离开屏幕退后一步，拉伸一下小腿，再轻轻左右扭转腰部！',
    '眺望远处放松双眼 20 秒，同时放松转动双肩！',
  ],
};

export function getTranslations(lang: Language): Translations {
  return lang === 'zh' ? ZH : EN;
}

export function getLocalizedRuleLabel(rule: MatchRule, lang: Language): string {
  if (lang === 'zh') {
    switch (rule) {
      case 'same':
        return '相同数字';
      case 'sum10':
        return '和为 10';
      case 'sum12':
        return '和为 12';
    }
  }
  switch (rule) {
    case 'same':
      return 'Same Pair';
    case 'sum10':
      return 'Sum to 10';
    case 'sum12':
      return 'Sum to 12';
  }
}

/** The rule as a small caption and one large word or number. */
export function getRulePlaque(rule: MatchRule, lang: Language): { caption: string; big: string } {
  if (rule === 'same') return lang === 'zh' ? { caption: '数字', big: '相同' } : { caption: 'Match', big: 'Same' };
  return { caption: lang === 'zh' ? '和为' : 'Sum to', big: rule === 'sum10' ? '10' : '12' };
}

export function getLocalizedPieceLabel(piece: ChessPiece, lang: Language): string {
  if (lang === 'zh') {
    switch (piece) {
      case 'rook':
        return '车（直线）';
      case 'bishop':
        return '象（斜线）';
      case 'knight':
        return '马（日字）';
    }
  }
  switch (piece) {
    case 'rook':
      return 'Rook (Straight)';
    case 'bishop':
      return 'Bishop (Diagonal)';
    case 'knight':
      return 'Knight (L-Shape)';
  }
}

export function getLocalizedPieceShortLabel(piece: ChessPiece, lang: Language): string {
  if (lang === 'zh') {
    switch (piece) {
      case 'rook':
        return '车';
      case 'bishop':
        return '象';
      case 'knight':
        return '马';
    }
  }
  switch (piece) {
    case 'rook':
      return 'Rook';
    case 'bishop':
      return 'Bishop';
    case 'knight':
      return 'Knight';
  }
}

export function getLocalizedDanceLabel(style: StretchDanceStyle, lang: Language): string {
  if (lang === 'zh') {
    switch (style) {
      case 'conga':
        return '珊瑚康加舞';
      case 'leaps':
        return '海豚跃核心';
      case 'chorus':
        return '珊瑚合唱队';
    }
  }
  switch (style) {
    case 'conga':
      return 'Synchronized Reef Conga';
    case 'leaps':
      return 'Dolphin Core Leaps';
    case 'chorus':
      return 'Coral Chorus Line';
  }
}

export function getLocalizedBossName(key: BossNameKey, lang: Language): string {
  if (lang === 'zh') {
    switch (key) {
      case 'angler':
        return '深渊灯笼鱼王';
      case 'leviathan':
        return '珊瑚利维坦';
      case 'kraken':
        return '海沟霸主';
      case 'megalodon':
        return '巨齿鲨皇';
      case 'hydra':
        return '深海九头蛇';
      case 'nautilus':
        return '铁甲鹦鹉螺';
    }
  }
  switch (key) {
    case 'angler':
      return 'Abyssal Angler';
    case 'leviathan':
      return 'Reef Leviathan';
    case 'kraken':
      return 'Trench Sovereign';
    case 'megalodon':
      return 'Megalodon King';
    case 'hydra':
      return 'Abyssal Hydra';
    case 'nautilus':
      return 'Iron Nautilus';
  }
}

export function formatBannerText(banner: HudBanner, lang: Language): string {
  const pieceLabel = banner.piece ? getLocalizedPieceShortLabel(banner.piece, lang) : '';
  const bossName = banner.bossNameKey
    ? getLocalizedBossName(banner.bossNameKey, lang)
    : lang === 'zh'
      ? '深海首领'
      : 'Reef Boss';
  const dmg = banner.damage ?? 1;

  if (lang === 'zh') {
    switch (banner.kind) {
      case 'match':
        return '消除成功！+1 防御 · 鱼群眩晕 4 秒';
      case 'matchShift':
        return `消除成功！+1 防御 · 下一步：${pieceLabel}`;
      case 'pieceShift':
        return `走法切换：${pieceLabel}`;
      case 'shield':
        return `护盾抵挡攻击！（-${dmg} 防御）`;
      case 'damage':
        return `核心受损！剩余 ${banner.lives ?? 0} 点生命`;
      case 'sonar':
        return '声呐冲击波！鱼群击退并眩晕 4 秒';
      case 'waveClear':
        return banner.healed
          ? `第 ${banner.wave ?? 1} 波来临！+1 防御 · +1 生命`
          : `第 ${banner.wave ?? 1} 波来临！+1 奖励防御`;
      case 'koiBonus':
        return '黄金锦鲤奖励！+2 防御 · +25% 声呐';
      case 'bossIntro':
        return `首领来袭：${bossName}！`;
      case 'bossScramble':
        return `首领干扰走法 → ${pieceLabel}！`;
      case 'bossRam':
        return `首领重撞！护盾抵挡（-${dmg} 防御）`;
      case 'bossDefeated':
        return banner.healed
          ? `${bossName} 已被击败！+2 防御 · +1 生命`
          : `${bossName} 已被击败！+2 奖励防御`;
      case 'wrongMove':
        return `无效走法 — ${pieceLabel}无法到达该位置`;
      case 'wrongMatch':
        return `数字不匹配 — 需要${banner.matchRule ? getLocalizedRuleLabel(banner.matchRule, lang) : '满足规则'}`;
    }
  }
  switch (banner.kind) {
    case 'match':
      return 'Matched! +1 DEF · Fish Stunned 4s';
    case 'matchShift':
      return `Matched! +1 DEF · Next Move: ${pieceLabel}`;
    case 'pieceShift':
      return `Piece Shifted: ${pieceLabel}`;
    case 'shield':
      return `Shield Absorbed Hit! (-${dmg} DEF)`;
    case 'damage':
      return `Core Hit! ${banner.lives ?? 0} ${banner.lives === 1 ? 'Life' : 'Lives'} Left`;
    case 'sonar':
      return 'Sonar Blast! Pair Cleared · Fish Knocked Back & Stunned 4s';
    case 'waveClear':
      return banner.healed
        ? `Wave ${banner.wave ?? 1}! +1 Bonus DEF · +1 Life`
        : `Wave ${banner.wave ?? 1}! +1 Bonus DEF`;
    case 'koiBonus':
      return 'Golden Koi! +2 Bonus DEF · +25% Sonar';
    case 'bossIntro':
      return `Boss: ${bossName}!`;
    case 'bossScramble':
      return `Boss Scrambled Piece → ${pieceLabel}!`;
    case 'bossRam':
      return `Boss Heavy Ram! (-${dmg} DEF)`;
    case 'bossDefeated':
      return banner.healed
        ? `${bossName} Defeated! +2 DEF · +1 Life`
        : `${bossName} Defeated! +2 Bonus DEF`;
    case 'wrongMove':
      return `Invalid Move — ${pieceLabel} Can't Reach`;
    case 'wrongMatch':
      return `Wrong Pair — Needs ${banner.matchRule ? getLocalizedRuleLabel(banner.matchRule, lang) : 'Rule Match'}`;
  }
}
