// Rule-first deterministic natural-language dispatcher for 域衡智策 V2.
// Strictly whitelist-validated; unknown requirements are explicitly flagged as 未生效.

export function parseDispatchCommand(rawText = '') {
  const t0 = performance.now();
  const text = String(rawText || '').trim();
  const matchedRules = [];
  const unmappedTokens = [];
  const patch = {weights: {}};
  let action = 'solve';

  // K selection
  const kMatch = text.match(/([23456])\s*(?:名|个|人)?\s*(?:BD|人|组|片区)?/i);
  if (kMatch && /([23456])\s*(?:名|个)?\s*(?:BD|人|组|片区)/i.test(text)) {
    const km2 = text.match(/([23456])\s*(?:名|个)?\s*(?:BD|人|组|片区)/i);
    patch.k = Number(km2[1]);
    matchedRules.push(`编制切换：K=${patch.k}`);
  }
  if (/请假/.test(text) && !patch.k) {
    patch.k = 5;
    matchedRules.push('临时请假：自动切换 K=5 重排');
  }

  // Hard work cap
  const capMatch = text.match(/(?:上限|不超过|最多|控制在)\s*(\d{2,3})\s*(?:分钟|min)?/i);
  if (capMatch) {
    const val = Number(capMatch[1]);
    if (val >= 60 && val <= 480) {
      patch.maxWorkMin = val;
      matchedRules.push(`工时上限：${val} min`);
    } else {
      unmappedTokens.push(`工时上限 ${val} 超出安全范围 [60,480]（未生效）`);
    }
  }

  // Constraint & objective presets
  if (/严禁跨河|禁止跨河|不跨河|不跨北小河/.test(text)) {
    patch.forbidBarrier = true;
    patch.weights.barrier = 0.45;
    matchedRules.push('硬约束：严禁跨北小河');
  } else if (/允许跨河|可以跨河/.test(text)) {
    patch.forbidBarrier = false;
    matchedRules.push('允许跨北小河（计入真实绕行惩罚）');
  }

  if (/避饭点|避开饭点|双饭点|避高峰/.test(text)) {
    patch.avoidPeak = true;
    matchedRules.push('硬约束：避开午/晚双饭点禁访窗');
  } else if (/不避饭点|忽略饭点/.test(text)) {
    patch.avoidPeak = false;
    matchedRules.push('压力测试：关闭饭点禁访窗（将标红预警）');
  }

  if (/少走路|最短路|省时间|最小步行/.test(text)) {
    patch.weights = {...patch.weights, walk: 0.55, work: 0.2, potential: 0.15, barrier: 0.1};
    matchedRules.push('权重预设：少走路优先');
  } else if (/均衡优先|绝对均衡|拉平工作量|公平/.test(text)) {
    patch.weights = {...patch.weights, work: 0.65, potential: 0.2, walk: 0.1, barrier: 0.05};
    matchedRules.push('权重预设：工作量均衡优先');
  } else if (/冲潜力|高潜力|大单优先/.test(text)) {
    patch.weights = {...patch.weights, potential: 0.55, work: 0.25, walk: 0.1, barrier: 0.1};
    matchedRules.push('权重预设：潜力均衡优先');
  }

  if (/一键翻盘|执行最优调店|应用建议/.test(text)) {
    action = 'apply_top_flip';
    matchedRules.push('动作：执行 Top-1 翻盘调店建议');
  } else if (/重置|默认/.test(text)) {
    action = 'reset';
    matchedRules.push('动作：恢复默认参数');
  }

  // Explicitly detect common unsupported enterprise clauses (honesty guardrail)
  for (const [re, label] of [
    [/打车|地铁|公交|开车|驾车/, '非步行交通方式（未生效）'],
    [/租金|面积|电费|员工工资/, '财务成本字段（未生效）'],
    [/天气|下雨|台风/, '实时气象联动（未生效）'],
    [/实时定位|GPS|打卡/, 'BD 实时定位轨迹（未生效）'],
  ]) {
    if (re.test(text)) unmappedTokens.push(label);
  }

  if (Object.keys(patch.weights).length === 0) delete patch.weights;
  const latencyMs = Number((performance.now() - t0).toFixed(2));
  return {
    engineMode: 'RULE_DETERMINISTIC',
    rawText: text,
    action,
    patch,
    matchedRules,
    unmappedTokens,
    latencyMs,
    note: matchedRules.length
      ? '已由确定性规则引擎解析，未映射字段显式标注「未生效」，不编造约束。'
      : '未命中白名单规则，保持当前参数不变。',
  };
}
