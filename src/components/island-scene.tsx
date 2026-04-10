import { GlassCard } from './glass-card';

export function IslandScene({
  level,
  energy,
  nextLevelEnergy,
  weather,
  companionMood,
  youDone,
  partnerDone,
  yourName,
  partnerName,
  unlockedDecorations,
}: {
  level: number;
  energy: number;
  nextLevelEnergy: number;
  weather: 'cloudy' | 'breezy' | 'sunny';
  companionMood: string;
  youDone: boolean;
  partnerDone: boolean;
  yourName: string;
  partnerName: string;
  unlockedDecorations: string[];
}) {
  const moodLabel =
    {
      waiting: '等你点亮',
      hopeful: '心动升温',
      glowing: '双向发光',
    }[companionMood] ?? '慢慢升温';
  const glowClass = weather === 'sunny' ? 'island-visual is-glowing' : 'island-visual';
  const subtitle =
    youDone && partnerDone
      ? '今天你们都完成了，小岛已经切到最甜的晴朗模式。'
      : youDone || partnerDone
        ? '已经有人先发光了，再补上一条打卡就会触发双人加成。'
        : '今天还没亮灯，一次小小运动就会让恋爱天气变好。';
  const whisper =
    youDone && partnerDone
      ? '今晚适合一起散步、互夸，或者认真看一眼对方今天的努力。'
      : youDone || partnerDone
        ? '差一点点就能把今天记成双人纪念日。'
        : '先开始的人，不是在卷，是在替这段关系按下发光键。';
  const ribbon =
    youDone && partnerDone ? '双向发光日' : youDone || partnerDone ? '再亮一盏灯' : '等待心动发生';

  return (
    <GlassCard>
      <div className="card-row card-row--spread card-row--wrap">
        <div>
          <p className="eyebrow">双人恋爱天气</p>
          <h3 className="card-title">Lv.{level} 恋恋小岛</h3>
          <p className="card-copy">{subtitle}</p>
          <p className="muted-copy">{whisper}</p>
        </div>
        <div className="pill pill--soft">岛屿心情：{moodLabel}</div>
      </div>

      <div className={glowClass}>
        <div className="island-ribbon">{ribbon}</div>
        <div className="island-halo" />
        <div className={`island-sun is-${weather}`} />
        <div className="island-water" />
        <div className="island-land" />
        <div className="island-companion">连心</div>
        <div className="island-note">{whisper}</div>
        <div className="island-token island-token--left">
          <span>{youDone ? '已亮' : '待亮'}</span>
          <small>{yourName}</small>
        </div>
        <div className="island-token island-token--right">
          <span>{partnerDone ? '已亮' : '等TA'}</span>
          <small>{partnerName}</small>
        </div>
      </div>

      <div className="stack-sm">
        <div className="card-row card-row--spread">
          <strong>恋爱能量</strong>
          <span>
            {energy} / {nextLevelEnergy}
          </span>
        </div>
        <div className="meter">
          <div className="meter__fill" style={{ width: `${(energy / nextLevelEnergy) * 100}%` }} />
        </div>
      </div>

      <div className="tag-row">
        {(unlockedDecorations.length ? unlockedDecorations : ['升到 Lv.2 解锁第一件双人装饰']).map((item) => (
          <span key={item} className="tag">
            {item}
          </span>
        ))}
      </div>
    </GlassCard>
  );
}
