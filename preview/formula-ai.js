/* PREVIEW ONLY. Stands in for the free AI model. The five examples replay what gpt-oss-120b really answered (formula-examples.js);
   any other idea goes to Claude through the page's sample capability, with the same instructions. Load it right after config.js. */
{
  if (!location.hash) location.hash = 'maker';                  // the preview opens at the changed section
  Members.formulaIdeas = FORMULA_EXAMPLES.map(x => x.idea);
  Members.formulaNote = L("In this preview, the five examples show the free AI model's real answers. Ideas you type are answered by Claude on your own account, because the preview can't reach the free model. Claude is stronger, so expect somewhat weaker results on the live site.", '在此预览版中，五个例子显示免费模型的真实回答。您输入的想法由 Claude 使用您的账户回答，因为预览版无法连接免费模型。Claude 较强，正式网站上的公式可能稍弱。');
  const read = t => { const x = JSON.parse(t.slice(t.indexOf('{'), t.lastIndexOf('}') + 1)); if (!x.reply) throw Error('no reply'); return {reply: String(x.reply), name: String(x.name || L('My formula', '我的公式')).slice(0, 40), code: x.code ? String(x.code) : null, avoid: [...new Set((x.avoid || []).map(Number))].filter(n => n >= 1 && n <= 49).slice(0, 18), bet: [6, 7, 8, 9, 10, 11, 12].includes(x.bet) ? x.bet : 6, mix: ['odd_even', 'low_high'].includes(x.balance) ? x.balance : 'any', check: ['plum_blossom', 'bazi_element'].includes(x.check) ? x.check : 'none'}; };
  Members.formula = async (talk, check) => {
    const known = talk.length === 1 && FORMULA_EXAMPLES.find(x => x.idea === talk[0].content);
    if (known) { await new Promise(r => setTimeout(r, 1200)); return {avoid: [], bet: 6, mix: 'any', check: 'none', ...known}; }
    const sample = await window.claude?.use?.('sample'); if (!sample) throw Error(L("Claude can't be reached from here. Open this page on claude.ai, or try one of the examples.", '这里无法连接 Claude。请在 claude.ai 打开此页，或试试例子。'));
    let messages = talk.map((m, i) => i ? m : {...m, content: FORMULA_PROMPT + "\n\nThe player's message:\n" + m.content});
    for (let go = 0; ; go++) {
      let text, a; try { text = (await sample(messages, {cache: false})).text; } catch (e) { throw Error(e?.code === 'rate_limited' ? L('Claude is busy. Please try again in a minute.', 'Claude 正忙，请稍后再试。') : e?.code === 'not_granted' ? L('The page needs your permission to ask Claude. Or try one of the examples.', '此页需要您允许才能询问 Claude，也可以试试例子。') : L("Claude didn't answer. Please try again.", 'Claude 没有回答，请再试一次。')); }
      let wrong; try { a = read(text); if (a.code) check(a.code); return a; } catch (e) { wrong = e.message; }
      if (go) throw Error(L(`The AI's formula didn't run, even after a second try: ${wrong} Please describe the idea more simply.`, `人工智能写的公式两次都无法运行：${wrong} 请把想法说得简单一些。`));
      messages = [...messages, {role: 'assistant', content: text}, {role: 'user', content: `The formula can't run: ${wrong} Correct it and answer with the whole JSON object again. Keep to the idea, and make it lighter if it takes too many steps.`}];
    }
  };
}
