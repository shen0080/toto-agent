/* English and Chinese. The pages are written in English. In Chinese, page() swaps every piece of text listed in PAGE,
   scripts call L(english, chinese), and tr() translates sentences that come from data.json or the member database.
   The choice stays in this browser. Loaded in the head, before every other script. */
const LANG = (() => {
  const asked = new URLSearchParams(location.search).get('lang');
  let kept = ''; try { if (asked) localStorage.setItem('toto-lang', asked); kept = localStorage.getItem('toto-lang'); } catch {}
  return [asked, kept].find(x => x === 'en' || x === 'zh') || (/^zh/i.test(navigator.language) ? 'zh' : 'en');
})();
const L = (en, zh) => LANG === 'zh' ? zh : en;
document.documentElement.lang = L('en', 'zh-Hans');
// Hidden until page() has run, so Chinese readers don't see a flash of English.
if (LANG === 'zh') document.documentElement.classList.add('turning');

const Lang = (() => {
  const HELPLINE = 'https://www.msf.gov.sg/ncpg/services/national-problem-gambling-helpline-and-webchat';
  const helpEn = `If gambling is causing worry, the <a href="${HELPLINE}">National Problem Gambling Helpline</a> is open daily, 8am to 11pm.`;
  const helpZh = `如果赌博让您困扰，可联系<a href="${HELPLINE}">全国嗜赌援助热线（National Problem Gambling Helpline）</a>，每天早上8点至晚上11点开放。`;
  const PAGE = {
    // titles, menu and footer
    'TOTO Prediction': 'TOTO 预测', 'Test your own TOTO method': '测试您自己的 TOTO 选号方法', 'Dream to TOTO numbers': '解梦得 TOTO 号码', 'Privacy at TOTO Prediction': 'TOTO 预测的隐私说明',
    '<span class="toto">TOTO</span> Prediction': '<span class="toto">TOTO</span> 预测', 'TOTO Prediction, home': 'TOTO 预测，首页', 'Main menu': '主菜单',
    'Home': '首页', 'Picks': '选号', 'Results': '成绩', 'Members': '会员', '<span>Dream<span class="long"> numbers</span><span class="slim">s</span></span>': '解梦',
    'Log in': '登录', 'Privacy': '隐私',
    'All picks': '全部选号', "The agent's six numbers, then every method's": '智能体的六个号码，以及每种方法的选号',
    'Reading': '卦象解读', 'Hetu, Luoshu and I Ching behind the pick': '选号背后的河图、洛书与易经', 'Test results': '测试成绩', 'Every method against random picks': '每种方法与随机选号的比较',
    'Live record': '实战记录', 'Real draws, win or lose': '真实开彩，输赢都记录', 'Revisions': '修订版', 'What changed in the agent and when': '智能体何时有了什么改变',
    'Your methods': '我的方法', 'Your picks and scores': '您的选号与得分', 'Design a method': '设计方法', 'Up to 3 of your own': '每人最多 3 种',
    'Decipher a dream': '解一个梦', 'Turn a dream into six numbers': '把梦境化为六个号码', 'Do they win?': '会中奖吗？', 'What we checked': '我们查证过什么', 'Where they come from': '号码的来源', 'The old books and number lists': '古书与旧号码表',
    'How it works': '运作方式', 'Scoring, data and playing safe': '计分、数据与理性投注', 'What we store and how to delete it': '我们保存什么、如何删除',
    [`This is an experiment with simulated money. It isn't betting advice and isn't connected to Singapore Pools. ${helpEn}`]: `这是一项使用模拟金额的实验，不是投注建议，也与新加坡博彩公司（Singapore Pools）无关。${helpZh}`,
    // connect your own agent
    "Ask about TOTO and 4D in your own AI. Free, no login.": "在您自己的 AI 里询问 TOTO 与 4D。免费，无需登录。",
    "Try asking: \"Has any TOTO Prediction method done better than luck?\"": "可以这样问：“TOTO Prediction 有没有哪种方法胜过运气？”",
    "See how to connect": "查看连接方法",
    "Connect your AI agent to TOTO Prediction": "把您的 AI 智能体连接到 TOTO 预测",
    "Connect your AI agent": "连接您的 AI 智能体",
    "Ask about TOTO and 4D in your own AI": "在您自己的 AI 里询问 TOTO 与 4D",
    "Connect your own AI agent": "连接您自己的 AI 智能体",
    "Ask about TOTO and 4D in the AI you already use. It can read our results, saved picks and track record. <strong>It's free, with no login.</strong>": "在您常用的 AI 里询问 TOTO 与 4D。它可以读取本站的开彩成绩、已保存的选号和过往记录。<strong>完全免费，无需登录。</strong>",
    "Choose your agent": "选择您的智能体",
    "Give your agent this address": "把这个地址交给您的智能体",
    "The connector uses MCP, a shared standard for AI agents. Any agent that accepts a remote MCP server can use this one address.": "连接器采用 MCP，这是 AI 智能体通用的标准。凡是支持远程 MCP 服务器的智能体，都可以使用这一个地址。",
    "Copy address": "复制地址",
    "Copy": "复制",
    "On a computer, open <a href=\"https://grok.com/connectors\">grok.com/connectors</a>.": "在电脑上打开 <a href=\"https://grok.com/connectors\">grok.com/connectors</a>。",
    "Choose New Connector, then Custom.": "选择 New Connector，再选择 Custom。",
    "Paste the address and finish adding it.": "贴上地址，完成添加。",
    "Start a chat and ask your question.": "打开新对话，提出您的问题。",
    "On a business plan, your team's admin has to add it first. We haven't tested Grok yet.": "若使用企业版，须先由团队管理员添加。我们尚未测试 Grok。",
    "Send your bot the message below.": "把下面这段话发给您的机器人。",
    "Check that the name and address it shows are right, then press Add it.": "确认它显示的名称和地址无误，再按 Add it。",
    "Type @ in the chat, choose TOTO Prediction and ask your question.": "在对话中输入 @，选择 TOTO Prediction，然后提出您的问题。",
    "The words \"custom server\" matter. Without them the bot may add something else. We haven't tested Grok Bot yet.": "“custom server”这两个词很重要，否则机器人可能添加别的东西。我们尚未测试 Grok Bot。",
    "Send Muse the message below.": "把下面这段话发给 Muse。",
    "If it asks, say the server uses streamable HTTP and needs no login or key.": "如果它询问，请说明服务器使用 streamable HTTP，无需登录或密钥。",
    "When it's saved, start a new chat and ask your question.": "保存之后，打开新对话，提出您的问题。",
    "Muse launched in the US only, so it may not be available to you yet. We haven't tested Muse yet.": "Muse 最初只在美国推出，您可能还不能使用。我们尚未测试 Muse。",
    "Run the command below where OpenClaw is installed.": "在安装了 OpenClaw 的电脑上运行下面的命令。",
    "Run <code>openclaw mcp probe toto</code>. It should find 4 tools.": "运行 <code>openclaw mcp probe toto</code>，应会找到 4 个工具。",
    "Ask your question.": "提出您的问题。",
    "Tested with OpenClaw on 29 December 2026.": "已于 2026 年 12 月 29 日用 OpenClaw 测试成功。",
    "Open the <a href=\"https://claude.ai/customize/connectors\">connectors page</a>.": "打开<a href=\"https://claude.ai/customize/connectors\">连接器页面</a>。",
    "Choose Add, then Add custom connector.": "选择 Add，再选择 Add custom connector。",
    "Paste the address, choose Continue, then Add.": "贴上地址，选择 Continue，再选择 Add。",
    "The Free plan allows one custom connector. Tested with Claude Code on 29 December 2026, but not yet in the Claude app.": "免费版可添加一个自定义连接器。已于 2026 年 12 月 29 日用 Claude Code 测试成功，但尚未在 Claude 应用中测试。",
    "Open ChatGPT on the web and go to Plugins.": "在网页版 ChatGPT 中打开 Plugins。",
    "Press the plus button, then choose Add custom MCP server.": "按加号，再选择 Add custom MCP server。",
    "Paste the address and choose no authentication.": "贴上地址，并选择无需验证。",
    "Choose Create as a plugin, then ask your question in a new chat.": "选择 Create as a plugin，然后在新对话中提出您的问题。",
    "OpenAI lists this for Business, Enterprise and Edu plans only. We haven't tested ChatGPT yet.": "OpenAI 只列出 Business、Enterprise 和 Edu 方案可用。我们尚未测试 ChatGPT。",
    "Another agent": "其他智能体",
    "Look in its settings for connectors, plugins or MCP servers.": "在设置中寻找连接器（connectors）、插件（plugins）或 MCP 服务器。",
    "Add a remote MCP server and paste the address.": "添加远程 MCP 服务器，并贴上地址。",
    "If it asks, choose streamable HTTP and no login.": "如果它询问，请选择 streamable HTTP 和无需登录。",
    "An agent without MCP support can't connect.": "不支持 MCP 的智能体无法连接。",
    "Apps change their menus, so the names may differ a little from these steps.": "各应用的菜单会更新，名称可能与以上步骤略有不同。",
    // connect tutorial
    "Look up a result": "查开彩成绩",
    "What were the last TOTO numbers, and what won first prize in 4D?": "上一期 TOTO 开了什么号码？4D 头奖是什么？",
    "TOTO draw 4247 on 28 December 2026 was 3, 17, 20, 24, 26 and 29, with 32 as the additional number. In 4D draw 5580 on 27 December, 0361 won first prize.": "2026 年 12 月 28 日的 TOTO 第 4247 期开出 3、17、20、24、26、29，特别号码是 32。12 月 27 日的 4D 第 5580 期，头奖是 0361。",
    "See the next pick": "看下一期选号",
    "What does TOTO Prediction pick for the next TOTO and 4D draws, and what are the odds?": "TOTO 预测为下一期 TOTO 和 4D 选了什么号码？中奖机会有多大？",
    "For TOTO draw 4248 on 1 January 2027 it picks 1, 4, 9, 28, 40 and 46. For 4D draw 5581 on 30 December it picks 2727. Draws are random: a TOTO ticket has about a 1 in 54 chance of matching 3 or more numbers, and a 4D Big bet about 1 in 435 of any prize.": "2027 年 1 月 1 日的 TOTO 第 4248 期，它选 1、4、9、28、40、46。12 月 30 日的 4D 第 5581 期，它选 2727。开彩是随机的：一张 TOTO 彩票对中 3 个或以上号码的机会约为 1/54，4D 大注中任何奖的机会约为 1/435。",
    "Check your own numbers": "核对您的号码",
    "Did 3 17 20 24 31 40 win in TOTO draw 4247? And did 3610 win in 4D draw 5580?": "3 17 20 24 31 40 在 TOTO 第 4247 期中奖了吗？3610 在 4D 第 5580 期中奖了吗？",
    "Your TOTO numbers matched four, 3, 17, 20 and 24, which is Group 5 and pays S$50. In 4D, 3610 has the same digits as the first prize, 0361, in another order. A S$1 Big bet wins nothing, but a S$1 iBet Big pays S$83.": "您的 TOTO 号码对中四个：3、17、20、24，属于第 5 组，奖金 S$50。4D 的 3610 与头奖 0361 数字相同，但次序不同。S$1 大注没有中奖，S$1 的 iBet 大注则可得 S$83。",
    "Ask if a method really works": "问问方法是否真的有效",
    "Has TOTO Prediction's I Ching method done better than luck in TOTO and 4D?": "TOTO 预测的易经选号法，在 TOTO 和 4D 上胜过运气了吗？",
    "Not clearly. Over 1,048 past TOTO draws it won 28 times. Luck alone gives about 20, and anywhere from 11 to 29 is usual. In 4D it won 11 times in 4,818 draws, the same as luck. It lost simulated money in both.": "没有明显胜过。在过去 1,048 期 TOTO 中，它赢了 28 次；单凭运气约为 20 次，11 至 29 次都属正常。在 4,818 期 4D 中，它赢了 11 次，与运气相同。两种游戏的模拟金额都是亏损。",
    "Let it keep watch for you": "让它替您留意",
    "The morning after every TOTO draw, check 3 17 20 24 31 40 with TOTO Prediction and tell me if they won.": "每期 TOTO 开彩后的第二天早上，用 TOTO 预测核对 3 17 20 24 31 40，告诉我有没有中奖。",
    "If your agent can run tasks on a schedule, it checks the new result each time and sends you the answer. If it can't, ask the question yourself after the draw. Results reach us a few hours after each draw.": "如果您的智能体能定时执行任务，它每次都会核对新成绩，再把结果告诉您。如果不能，请在开彩后自己提问。成绩会在开彩后几小时内更新到本站。",
    "Try it with five questions": "用五个问题试试看",
    "Once your agent is connected, copy a question and send it. The facts in these examples came from the connector on 29 December 2026. Your agent will use its own words and the newest draws.": "智能体连接好之后，复制一个问题发给它。以下示例的内容取自连接器在 2026 年 12 月 29 日的数据。您的智能体会用自己的说法，并采用最新的开彩数据。",
    "Function used:": "使用的功能：",
    "See the tutorial": "看教程",
    "Draws are random, and no method here has beaten random picks. One TOTO ticket has about a 1 in 54 chance of matching 3 or more numbers.": "开彩是随机的，本站没有任何方法胜过随机选号。一张 TOTO 彩票对中 3 个或以上号码的机会约为 54 分之 1。",
    "What your agent can see": "您的智能体能看到什么",
    "Only what's public": "只有公开内容",
    "It reads the same results, picks and records that anyone can see on this site.": "它读取的成绩、选号和记录，都是任何人在本站可以看到的。",
    "Nothing about you": "看不到您的资料",
    "It can't see or change your account, your methods or your 八字, and it can't buy tickets.": "它看不到也不能更改您的账户、方法或八字，也不能买彩票。",
    "Your AI company's rules": "AI 公司的规定",
    "What you ask, and what your agent reads here, is handled under your AI company's own terms.": "您提出的问题，以及智能体在本站读取的内容，均按您所用 AI 公司的条款处理。",
    "What happens when you connect an AI agent": "连接 AI 智能体时会怎样",
    "Your agent reads only what this site already shows to everyone. It sends us its requests, such as a draw number or the numbers you want checked, and we don't save them. Requests pass through Cloudflare to Supabase, which runs the connector. These companies may keep technical logs for a short time, such as the network address a request came from. Your AI company handles your questions and our answers under its own terms.": "您的智能体只能读取本站已向所有人公开的内容。它会把请求发给我们，例如期数或您想核对的号码，我们不会保存。请求经 Cloudflare 传到运行连接器的 Supabase，这两家公司可能会短期保留技术日志，例如请求来自哪个网络地址。您的问题和我们的回答，由您所用的 AI 公司按其条款处理。",
    // hourly training
    "It trains itself every hour": "它每小时自我训练",
    "The agent writes its own formulas and tries them on past draws with the results hidden. It does the same on made-up draws, to see what luck alone can do.": "智能体自己写公式，在隐藏结果的过往开彩上试用；同时也在虚构开彩上做同样的事，看看单凭运气能做到什么。",
    "until the next training": "后进行下次训练",
    "formulas tried in the last run": "个公式在上次训练中试过",
    "See the last training and its best 3": "查看上次训练与前三名",
    "Hourly training": "每小时训练",
    "What it tried in the last hour": "过去一小时试了什么",
    "See the hourly training": "查看每小时训练",
    "Hourly training at TOTO Prediction": "TOTO 预测的每小时训练",
    "Watch the agent train, hour by hour": "看智能体每小时训练",
    "Every hour it replays past draws with the results hidden, using formulas it writes itself. It does the same on made-up random draws, to see what luck alone can do. <strong>No formula has shown it can beat chance.</strong>": "它每小时在隐藏结果的情况下重演过往开彩，使用自己写的公式；同时也在虚构的随机开彩上做同样的事，看看单凭运气能做到什么。<strong>至今没有公式显示能胜过运气。</strong>",
    "Loading the latest training…": "正在载入最新训练…",
    "The last training": "上次训练",
    "Every replay in one picture": "所有重演一览",
    "Play again": "重播",
    "Each dot is one replay. The further right it lands, the more numbers it matched. The best 3 on each side carry their place.": "每个圆点是一次重演，落点越靠右，对中的号码越多。上下两组的前三名标有名次。",
    "The best 3 of that hour": "该小时的前三名",
    "Hour by hour": "逐小时对比",
    "Show as a table": "以表格显示",
    "What happens in one replay": "一次重演的过程",
    "Invent": "发明",
    "It writes and tests 1,000 formulas, using only the draws before this point.": "只用此前的开彩，写出并测试 1,000 个公式。",
    "Lock": "锁定",
    "It locks in the best one.": "锁定最好的一个。",
    "Play blind": "盲测",
    "That formula picks six numbers for each of the next 25 to 100 draws, with the results hidden.": "用这个公式为接下来的 25 至 100 期各选六个号码，结果保持隐藏。",
    "Reveal": "揭晓",
    "The results open and the matches are counted.": "公开结果，计算对中的号码。",
    "Learn": "学习",
    "It favours the ingredients that did better, then goes round again until the past draws run out.": "偏重表现较好的材料，然后再来一轮，直到过往开彩用完。",
    "Doing well here proves nothing yet, because the best of many tries always looks good. A formula becomes a new revision only by winning on future draws. <a href=\"index.html#versions\">See the revisions</a>": "在这里表现好还不能证明什么，因为多次尝试中最好的总会好看。公式只有在未来的开彩中获胜，才会成为新的修订版。<a href=\"index.html#versions\">查看修订版</a>",
    "What the formulas are made of": "公式由什么组成",
    // gut feeling test
    "Gut feeling test": "直觉测试",
    "Lock in six numbers you sense": "锁定您感应到的六个号码",
    "Gut feeling test at TOTO Prediction": "TOTO 预测的直觉测试",
    "Can anyone sense the next draw?": "有人能感应下一期吗？",
    "Before each draw, choose the six numbers you feel and lock them in. We compare them with luck, however the feeling came to you. <strong>It's free, and no bet is placed.</strong>": "每期开彩前，选出您感应到的六个号码并锁定。无论感觉从何而来，我们都会拿它与运气比较。<strong>完全免费，不会下注。</strong>",
    "Your record": "您的记录",
    "Everyone together": "所有人合计",
    "How the test works": "测试如何进行",
    "One pick for each draw": "每期一次",
    "Your numbers can't be changed once they're locked. Each draw closes at 6pm Singapore time on the day, and nobody else sees your numbers.": "号码锁定后不能更改。每期在开彩当天新加坡时间下午 6 时截止，其他人看不到您的号码。",
    "What counts as real": "怎样才算真的",
    "Luck alone matches 0.73 of the 6 winning numbers a draw. After 20 draws, a record that luck would give less than 1 time in 100 stands out. With many people taking part, the bar rises to match.": "单凭运气，每期平均对中 6 个中奖号码中的 0.73 个。满 20 期后，若凭运气得到同样成绩的机会低于百分之一，便算突出。参加的人越多，标准也相应提高。",
    "Then do it again": "然后再做一次",
    "Someone will always look gifted by luck. So a record that stands out has to do it again over the next 20 draws before we call it a sign of something real.": "总会有人碰巧显得有天赋。因此，突出的记录必须在接下来的 20 期再次做到，我们才会视为真实迹象。",
    "What we know so far": "目前所知",
    "We checked 413 past draws. Jackpot winners among all players: 327. Expected from luck: 332. That shows no sign that players as a group sense the result, but a few gifted people wouldn't show up in it.": "我们查看了过往 413 期。所有玩家中的头奖中奖份数为 327，凭运气预计为 332。这没有显示玩家整体能感应结果，但少数有天赋的人不会在其中显现。",
    "This is an experiment, not a reason to bet more. A strong feeling doesn't improve your odds.": "这是一项实验，不是多下注的理由。强烈的感觉不会提高您的中奖机会。",
    // crowd score
    "What the crowd score means": "人气分是什么意思",
    "It estimates how many people you'd share a top prize with. An average pick scores 100, and a score of 80 means about 20% fewer people. The four biggest prizes are split between everyone who wins them, so a lower score means a bigger share if you win.": "人气分估计您要与多少人分大奖。平均选号为 100 分，80 分表示大约少 20% 的人。最高四个奖级由所有中奖者平分，所以分数越低，中奖时分到的越多。",
    "Your chance of winning is the same whatever the score, and on average every bet still loses money.": "无论分数高低，中奖机会都一样，而且平均而言每次投注仍会亏钱。",
    "Players favour 5 to 12 and mostly avoid 37 to 48. We learned this from the published winner counts of 207 draws. It then forecast how the number of winners would rise and fall over the next 104 draws (correlation 0.90, where 1 is perfect).": "玩家偏爱 5 至 12，较少选 37 至 48。这是我们从 207 期公布的中奖人数中得出的，并据此预测了之后 104 期中奖人数的高低变化（相关系数 0.90，1 为完全吻合）。",
    // home
    "Some methods read the old books": "有些方法读古书",
    "BaZi, the I Ching, Western and Vedic astrology, numerology and the Egyptian decans each choose their own six numbers. The figure here is the bagua, the eight trigrams around the taiji.": "八字、易经、西方与印度占星、数字命理和埃及旬星，各自选出六个号码。这里的图形是八卦：八个卦象环绕太极。",
    "BaZi, the I Ching, Western and Vedic astrology, numerology and the Egyptian decans each choose their own 4D number. The figure here is the bagua, the eight trigrams around the taiji.": "八字、易经、西方与印度占星、数字命理和埃及旬星，各自选出一个 4D 号码。这里的图形是八卦：八个卦象环绕太极。",
    "See the reading behind the pick": "看选号背后的卦象",
    "See every method's numbers": "看每种方法的号码",
    "See the test results": "看测试成绩",
    "See how the agent trains": "看智能体如何训练",
    "Others measure the sky": "有些方法测量天象",
    "The Moon's phase and distance, the tides, the pull of the planets, sunspots and magnetic storms. Eight more methods look for patterns in past results, one of them with machine learning.": "月相与月距、潮汐、行星引力、太阳黑子和地磁暴。另有八种方法从过往开彩中寻找规律，其中一种使用机器学习。",
    "The Moon's phase, direction and distance, the tides and the pull of the planets. Nine more methods look for patterns in past results, one of them with machine learning.": "月相、月亮的方位与距离、潮汐和行星引力。另有九种方法从过往开彩中寻找规律，其中一种使用机器学习。",
    "So far, chance wins": "至今，赢家是运气",
    "This cloud shows where a hydrogen electron is likely to be found. Even physics gives only the odds, and a TOTO draw is the same.": "这团云显示氢原子的电子可能出现在哪里。连物理学也只能给出概率，TOTO 开彩也是如此。",
    "This cloud shows where a hydrogen electron is likely to be found. Even physics gives only the odds, and a 4D draw is the same.": "这团云显示氢原子的电子可能出现在哪里。连物理学也只能给出概率，4D 开彩也是如此。",
    "past draws tested": "期过往开彩测试",
    "methods that clearly beat random picks": "种方法明显胜过随机选号",
    "methods that clearly beat luck": "种方法明显胜过运气",
    "rough chance that a ticket matches 3 or more": "约略机会：一张彩票对中 3 个或以上",
    "rough chance that a number wins a Big prize": "约略机会：一个号码赢得“大”奖项",
    "1 in 54": "1/54",
    "1 in 435": "1/435",
    "Think you can do better?": "您有更好的方法吗？",
    "Design up to 3 methods of your own, from the Moon, your 八字 or your lucky numbers. They're scored after every draw with simulated money.": "用月亮、您的八字或幸运号码，设计最多 3 种自己的方法。每期开彩后以模拟金额计分。",
    "Design up to 3 methods of your own, from the Moon, your 八字 or your lucky digits. They're scored after every draw with simulated money.": "用月亮、您的八字或幸运数字，设计最多 3 种自己的方法。每期开彩后以模拟金额计分。",
    'Can an agent predict <span class="toto">TOTO?</span> We test it in public.': '<span class="phrase">智能体能预测</span> <span class="phrase"><span class="toto">TOTO</span> 吗？</span><span class="phrase">我们公开测试。</span>',
    'It saves its picks before each draw, then gets scored against random picks. <strong>So far, no method has shown it can beat chance.</strong>': '它在每期开彩前保存选号，开彩后与随机选号比较得分。<strong>至今没有任何方法证明能胜过运气。</strong>',
    'See the next pick': '看下期选号', 'Test your own method': '测试我的方法', '<span lang="zh">榜</span> Top 3 members': '前三名会员',
    'Simulated money, ranked by return per dollar. With few draws, a high place is mostly luck.': '金额为模拟，按每元回报排名。期数少时，名次高多半靠运气。',
    'Loading the latest picks…': '正在载入最新选号…', "These numbers don't improve your odds. An Ordinary ticket has about a 1 in 54 chance of matching 3 or more.": '这些号码不会提高您的中奖机会。普通投注对中 3 个或以上号码的机会都约为 54 分之 1。',
    'The reading behind the pick': '选号背后的卦象', "Six of the agent's methods come from old traditions, two of them, BaZi and the I Ching, built on these Chinese diagrams. The diagrams are traditional. Turning them into lottery numbers is our own rule.": '智能体有六种方法源自古老传统，其中八字与易经两种以下列中国图式为基础。图式是传统的，把它们化为彩票号码则是我们自订的规则。',
    '<span lang="zh">河图</span> Hetu': '河图', 'The River Map pairs the numbers 1 to 10 with the five elements: 1 and 6 water, 2 and 7 fire, 3 and 8 wood, 4 and 9 metal, 5 and 10 earth. The BaZi method picks balls whose last digit belongs to the draw day\'s lucky element.': '河图把 1 至 10 配以五行：一六为水，二七为火，三八为木，四九为金，五十为土。八字法选取尾数属于开彩日喜用五行的号码。',
    '<span lang="zh">洛书</span> Luoshu': '洛书', "Every row, column and diagonal of this nine-palace square adds up to 15. The BaZi method ranks its balls by the Flying Stars that move through it. The red palaces hold the agent's current numbers, counted in nines.": '九宫格的每一行、每一列和对角线相加都是 15。八字法按飞入九宫的飞星为号码排序。红色的宫位是智能体本期号码所在，以九为一轮推算。',
    '<span lang="zh">梅花易数</span> Plum Blossom I Ching': '梅花易数', 'Does checking picks with Chinese divination help?': '用中国占卜检验选号有帮助吗？',
    'How every method did on past draws': '每种方法在过往开彩中的表现', '<i class="dot"></i>wins with 3 or more matches': '<i class="dot"></i>对中 3 个或以上的次数', '<i class="mid"></i>average random picker': '<i class="mid"></i>随机选号的平均', '<i class="zone"></i>where 95% of random pickers land': '<i class="zone"></i>95% 的随机选号落在此范围',
    'Every pick for the next draw': '下一期的全部选号', "Recursive self-improvement training": "递归式自我改进训练",
    "Recursive self-improvement means the agent uses its own results to change how it picks, then does it again. After each draw it scores itself, updates what it has learned and tries 20 new recipes for combining the methods and 5,000 new formulas of its own. The best ones become challengers.": "递归式自我改进，是指智能体用自己的成绩来改变选号方式，然后不断重复。每期开彩后，它会为自己评分、更新所学，并尝试 20 种组合各方法的新配方，以及 5,000 个自创的新公式，最好的成为挑战者。",
    "Every hour it also trains in a sandbox: it plays through past draws as if they were live, and sees each result only after its pick is locked.": "它每小时还会在沙盒中训练：把过往开彩当作实战逐期重玩，选号锁定之后才会看到结果。",
    "<strong>Only a better revision is published.</strong> A challenger takes over only when it wins more than the current revision on draws neither has seen, by more than luck explains. That could take years, or never happen.": "<strong>只有更好的修订版才会发布。</strong>在双方都没见过的开彩中，挑战者必须赢得比现有修订版多，而且差距超出运气所能解释，才会取而代之。这可能要很多年，也可能永远不会发生。",
    "In its first training run, the agent wrote and tested 15,000 formulas on past draws. The best one looked promising at first, then did slightly worse than chance on 1,789 older draws, so it wasn't published.": "在首次训练中，智能体自行编写了 15,000 个公式，并用过往开彩测试。最好的一个起初看似有希望，但在 1,789 期更早的开彩中，成绩略低于随机水平，因此没有发布。",
    // How it works: the key functions
    'Beyond the picks': '不只是每期选号',
    'Your own AI agent': '您自己的 AI 智能体',
    'Connect the AI you already use to our results, saved picks and track record. It can only read them, and it needs no login. <a href="connect.html">Connect your agent</a>': '让您常用的 AI 连接我们的开彩成绩、已保存的选号和往绩。它只能读取，无需登录。<a href="connect.html">连接您的智能体</a>',
    'Between draws, the agent practises on past ones with the results hidden. It trains about once an hour. A formula it finds has to win on future draws before it can replace the current version. <a href="training.html">See the training</a>': '在两期开彩之间，智能体用过去的开彩练习，结果先隐藏，大约每小时训练一次。它找到的公式必须在今后的开彩中胜出，才能取代现有版本。<a href="training.html">查看训练</a>',
    'Your own methods': '您自己的方法',
    'Members can design up to 3 methods, from their 八字, the Moon or their lucky numbers. They\'re scored in simulated money, like the agent. <a href="methods.html">Design a method</a>': '会员最多可设计 3 个方法，可用自己的八字、月亮或幸运号码。计分方式与智能体相同，用模拟金钱。<a href="methods.html">设计方法</a>',
    'Lock in six numbers you sense before a draw. After 20 draws, we can tell whether your record stands out from luck. <a href="gut.html">Take the test</a>': '在开彩前锁定您感应到的六个号码。20 期之后，就能看出您的记录是否明显有别于运气。<a href="gut.html">参加测试</a>',
    'Your own 4D methods': '您自己的 4D 方法',
    'Members can design up to 3 methods, from their 八字, the Moon or their own digits. They\'re scored in simulated money, like the agent. <a href="4d-methods.html">Design a 4D method</a>': '会员最多可设计 3 个方法，可用自己的八字、月亮或自选数字。计分方式与智能体相同，用模拟金钱。<a href="4d-methods.html">设计 4D 方法</a>',
    'Describe a dream, and old dream books and lotteries turn its symbols into up to three 4D numbers. In our check on past draws, made-up dreams won as often as chance. <a href="4d-dream.html">Decipher a dream</a>': '说出您的梦，古老的解梦书和彩票会把梦中的事物变成最多三个 4D 号码。我们用过去的开彩检验过：虚构的梦，中奖次数与运气相当。<a href="4d-dream.html">解梦</a>',
    'Scoring': '计分', 'Each pick is a simulated S$1 bet, and its score is the prize minus the bet. Three matching numbers pay S$10, so they score +S$9. A miss scores −S$1, including 2 numbers plus the additional number. The top four prizes use each draw\'s published amount. On average, a bet loses about half its money. System bets are scored the same way, prize minus cost, but the agent learns only from the Ordinary bet.': '每次选号当作一注 S$1 的模拟投注，得分为奖金减去投注额。对中 3 个号码得 S$10，即 +S$9。不中为 −S$1，对中 2 个号码加附加号码也算不中。前四个奖项按每期公布的奖金计算。平均而言，每注会亏掉约一半的钱。系统投注以同样方式计分，即奖金减去费用，但智能体只从普通投注中学习。',
    'No hindsight': '不作事后聪明', "Every pick is saved before the draw and never changed. A pick saved late doesn't count. In the past-draw test, each method saw only the draws before the one it was picking for.": '每次选号都在开彩前保存，之后不再更改，迟存的不算。在过往开彩的测试中，每种方法只能看到所选那一期之前的开彩结果。',
    'Data': '数据', 'Results: <a href="https://github.com/TheEverestLab/TOTO-SG-Data">TOTO-SG-Data</a> and <a href="https://github.com/playingmeow/SingaporePools">SingaporePools dataset</a>, checked against each other. Solar data: <a href="https://kp.gfz.de/">GFZ Potsdam</a> (CC BY 4.0), sunspot numbers from WDC-SILSO (CC BY-NC 4.0).': '开彩结果：<a href="https://github.com/TheEverestLab/TOTO-SG-Data">TOTO-SG-Data</a> 与 <a href="https://github.com/playingmeow/SingaporePools">SingaporePools dataset</a>，两者互相核对。太阳数据：<a href="https://kp.gfz.de/">GFZ Potsdam</a>（CC BY 4.0），太阳黑子数来自 WDC-SILSO（CC BY-NC 4.0）。',
    'Play safe': '理性投注', [`This is an experiment, not betting advice, and it isn't connected to Singapore Pools. Always check results with the official source. ${helpEn}`]: `这是一项实验，不是投注建议，也与新加坡博彩公司（Singapore Pools）无关。开彩结果请以官方公布为准。${helpZh}`,
    // 4D
    'Test your own 4D method': '测试您自己的 4D 选号方法', 'Digits to avoid, up to 5': '避开的数字，最多 5 个', 'Your own digits': '自选数字', 'First digit': '第一位', 'Second digit': '第二位', 'Third digit': '第三位', 'Fourth digit': '第四位',
    'Optional. Leave a place empty and your ingredients choose its digit.': '可不填。留空的位置由您选的成分决定。', 'Choose the settings and a name. Nothing is saved until you press Save.': '选择设定并取一个名称。按下保存之前，什么都不会保存。',
    'Design up to 3 ways of picking a 4D number. The agent uses them before every 4D draw and scores them with simulated money. <strong>No method has shown it can beat chance.</strong>': '您可以设计最多 3 种 4D 选号方法。智能体会在每期 4D 开彩前使用它们，并以模拟金额计分。<strong>没有任何方法证明能胜过运气。</strong>',
    'Dream to 4D numbers': '解梦得 4D 号码', 'Turn a dream into 4D numbers': '把梦境化为 4D 号码', 'Members\' forum at 4D Prediction': '4D 预测会员论坛', 'Privacy at 4D Prediction': '4D 预测的隐私说明', 'Your 4D Prediction account': '我的 4D 预测账户',
    'Describe it in English or Chinese. You get its symbols, what the old dream books say, and up to three 4D numbers.': '用中文或英文描述梦境，就能看到其中的意象、古代解梦书的说法，以及最多三个 4D 号码。',
    "Dream numbers don't improve your odds. Any 4D number has about a 1 in 435 chance of winning a Big prize.": '梦境号码不会提高您的中奖机会。任何 4D 号码中“大”奖项的机会都约为 435 分之 1。',
    'We have no record of dreams saved before each draw, so past results can\'t test this either. We did check our rules with 963,600 made-up dreams on 4,818 past draws. They won a Big prize 2,218 times, against 2,216 expected by chance. Only real dreams saved before their draws can be a fair test.': '我们没有开彩前保存的梦境记录，所以过往成绩也无法验证。我们用 963,600 个虚构的梦在 4,818 期过往开彩中检验了我们的规则，“大”奖项中了 2,218 次，单凭运气预计为 2,216 次。只有开彩前保存的真实梦境，才能作公平的检验。',
    'These come first. Four digits are used as they are, and longer numbers are cut into fours. A shorter one joins the next pair, so 38 and a snake (32) give 3832.': '优先采用。四位数直接使用，更长的每四位一组。较短的与下一对数字相连，例如 38 加上蛇（32）得出 3832。',
    'Joining the old numbers into 4D numbers is our choice, not tradition. Each symbol gives one pair of digits, then a second, in the order you dreamt them. A last pair left alone is completed with its Hetu element numbers.': '把旧号码连成 4D 号码是我们的选择，并非传统。每个意象按梦中出现的顺序先给出一对数字，再给第二对。最后若剩下单独一对，就用它所属五行的河图数补足。',
    '<span class="words-only">Switch to </span>4D': '<span class="words-only">切换到 </span>4D', '<span class="words-only">Switch to </span><span class="toto">TOTO</span>': '<span class="words-only">切换到 </span><span class="toto">TOTO</span>',
    '4D Prediction': '4D 预测',
    '4D Prediction, home': '4D 预测，首页',
    'The agent\'s 4D number, then every method\'s': '智能体的 4D 号码，以及每种方法的选号',
    'Can an agent predict 4D? We test it in public.': '<span class="phrase">智能体能预测</span> <span class="phrase">4D 吗？</span><span class="phrase">我们公开测试。</span>',
    'It saves a 4D number before each draw, then gets scored against luck. <strong>So far, no method has shown it can beat chance.</strong>': '它在每期开彩前保存一个 4D 号码，开彩后与运气比较得分。<strong>至今没有任何方法证明能胜过运气。</strong>',
    'Talk about it in the forum': '到论坛聊聊',
    'Latest 4D result': '最新 4D 开彩结果',
    'Every pick for the next 4D draw': '下一期 4D 的全部选号',
    'These numbers don\'t improve your odds. Every 4D number has the same chance in every draw.': '这些号码不会提高您的中奖机会。每期开彩中，每个 4D 号码的机会都相同。',
    '<i class="dot"></i>wins of any prize': '<i class="dot"></i>中任何奖项的次数',
    '<i class="mid"></i>average by luck': '<i class="mid"></i>单凭运气的平均',
    '<i class="zone"></i>where luck lands 95% of the time': '<i class="zone"></i>单凭运气，95% 会落在此范围',
    'The 4D agent trains the same way as the TOTO agent, but separately. After each draw it scores itself, updates what it has learned and tries 20 new recipes for combining the methods. The best ones become challengers.': '4D 智能体的训练方式与 TOTO 智能体相同，但两者分开进行。每期开彩后，它会为自己评分、更新所学，并尝试 20 种组合各方法的新配方，最好的成为挑战者。',
    'Exact 4D wins are rare, so the agent learns from digits in the right place, and challengers are judged on wins in any order.': '4D 完全对中的机会很少，因此智能体从位置正确的数字中学习，挑战者则以不计顺序的中奖次数来评判。',
    'Each pick is a simulated bet, and its score is the prize minus the cost. S$1 on Big pays S$2,000, S$1,000 or S$490 for the top three prizes, S$250 for a Starter and S$60 for a Consolation. Small pays S$3,000, S$2,000 or S$800 for the top three only. On average, Big loses about a third of the money and Small about two fifths.': '每次选号当作一注模拟投注，得分为奖金减去费用。大（Big）每注 S$1，头三奖分别为 S$2,000、S$1,000 和 S$490，入围奖 S$250，安慰奖 S$60。小（Small）只有头三奖，分别为 S$3,000、S$2,000 和 S$800。平均而言，大约亏三分之一，小约亏五分之二。',
    '4D results since April 1991: <a href="https://github.com/playingmeow/SingaporePools">SingaporePools dataset</a>, <a href="https://github.com/apiusage/sg-4d-json">sg-4d-json</a>, <a href="https://github.com/bernardsoh-cmyk/SG-4D">SG-4D</a> and <a href="https://github.com/darrentan90/hobeh-draws">hobeh-draws</a>. A result is used only when two sources agree on all 23 numbers. Prizes follow the <a href="https://www.gra.gov.sg/licenses-approvals/regulatory-approvals-for-other-gambling-operators/games/game-rules/lotteries-game-rules-(singaporepools)">official 4D Game Rules</a>.': '1991 年 4 月以来的 4D 开彩结果：<a href="https://github.com/playingmeow/SingaporePools">SingaporePools dataset</a>、<a href="https://github.com/apiusage/sg-4d-json">sg-4d-json</a>、<a href="https://github.com/bernardsoh-cmyk/SG-4D">SG-4D</a> 和 <a href="https://github.com/darrentan90/hobeh-draws">hobeh-draws</a>。只有两个来源的 23 个号码完全一致时才采用。奖金依据<a href="https://www.gra.gov.sg/licenses-approvals/regulatory-approvals-for-other-gambling-operators/games/game-rules/lotteries-game-rules-(singaporepools)">官方 4D 游戏规则</a>。',
    // methods
    'Put your own method to the test': '让您的方法接受考验', 'Design up to 3 ways of picking numbers. The agent uses them before every draw and scores them with simulated money. <strong>No method has shown it can beat chance.</strong>': '您可以设计最多 3 种选号方法。智能体会在每期开彩前用它们选号，并以模拟金额计分。<strong>至今没有任何方法证明能胜过运气。</strong>',
    "Member accounts aren't open yet": '会员账户尚未开放', "You'll be able to sign in here and add your own methods. Until then, see how the agent's methods are doing.": '日后您可以在这里登录并加入自己的方法。在那之前，可以先看看智能体各种方法的表现。', "See the agent's results": '看智能体的成绩',
    'Log in or join': '登录或加入', "New here? The same steps create your account. It's free, and there's no password.": '第一次来？按同样步骤即可建立账户，完全免费，也无需密码。',
    'Email address': '电邮地址', 'Email me a code': '把验证码发给我', 'Code from the email': '电邮中的验证码', 'Continue': '继续', 'For people aged 18 and over. We never show your email to other members. <a href="privacy.html">What we store</a>': '仅限 18 岁及以上人士。我们绝不会向其他会员显示您的电邮。<a href="privacy.html">我们保存什么</a>',
    'Choose your username': '选一个用户名', "Every username is different. Anyone can see it on your forum posts and in the top 3, so don't use your full real name.": '每个用户名都是唯一的。任何人都能在您的论坛帖子和前三名榜上看到它，因此请不要使用真实全名。', 'Username': '用户名', 'Save username': '保存用户名', 'Letters, numbers, underscores or Chinese characters, up to 20, with no spaces.': '可用英文字母、数字、下划线或汉字，最多 20 个，不可有空格。', "I'm 18 or older": '我已年满 18 岁',
    'Tell the agent your idea and it fills in the settings, or set them yourself. Nothing is saved until you press Save.': '把想法告诉智能体，由它填写设定，或自己设定。按下保存之前，什么都不会保存。',
    'Ask the agent': '问问智能体', 'Your idea': '您的想法', 'For example: trust the Moon, include 8 and 18, avoid 4': '例如：相信月亮，要有 8 和 18，避开 4', 'Send': '发送', "Your messages go to Gemma, a free AI model run by Google through OpenRouter, or by Cloudflare. We don't keep them, but those companies may for a while. Please leave out personal details.": '您的信息会交由免费 AI 模型 Gemma 回复，它由 Google 经 OpenRouter 运行，或由 Cloudflare 运行。我们不保存，但这些公司可能会保留一段时间。请勿填写个人资料。',
    'Settings': '设定', 'Method name': '方法名称', 'Suggest a name': '建议名称', 'Bet type': '投注类型', 'Balance': '平衡', 'Any mix': '不限', 'Half odd, half even': '单双各半', 'Half 1–24, half 25–49': '1–24 与 25–49 各半',
    'Divination check': '占卜检验', 'None': '不用', 'Plum Blossom I Ching': '梅花易数', 'BaZi lucky element': '八字喜用五行', 'Your numbers, up to 6': '您的号码，最多 6 个', 'Numbers to avoid, up to 18': '避开的号码，最多 18 个', 'Ingredients and their strength': '成分与强度',
    'Save this method': '保存这个方法', "Saved settings can't be changed, so the score stays honest. You can retire a method and start a new one from zero.": '设定保存后不能更改，这样得分才真实。您可以停用一个方法，再从零开始新的方法。',
    'Your TOTO Prediction account': '我的 TOTO 预测账户', "You're not logged in": '您尚未登录', 'Log in to see your account, or join for free.': '登录后可查看账户，也可免费加入。', 'Your details': '我的资料', 'Net score': '净得分', 'Methods': '方法', 'See your methods': '查看我的方法', 'Delete account': '删除账户', "This can't be undone.": '删除后无法恢复。',
    'Your account': '我的账户', 'Change username': '更改用户名', 'Log out': '退出登录', 'Delete my account': '删除我的账户', 'This deletes your username, 八字, methods, scores and forum posts for good.': '这会永久删除您的用户名、八字、方法、得分和论坛帖子。', 'Delete everything': '全部删除', 'Keep my account': '保留账户',
    // dreams
    'What did you dream?': '您梦见了什么？', 'Describe it in English or Chinese. You get its symbols, what the old dream books say, and TOTO numbers for every bet type.': '用中文或英文描述梦境，就能看到其中的意象、古代解梦书的说法，以及每种投注类型的 TOTO 号码。', 'Your dream': '您的梦',
    'I was flying over the sea when a big snake chased me. Then my late grandmother gave me a red packet with 38 inside.': '我在大海上飞，一条大蛇追着我。后来，过世的外婆给了我一个红包，里面有 38 元。',
    'Decipher my dream': '为我解梦', 'Clear': '清除', '<span id="dream-sample">This is an example. Type your own dream over it. </span>Typed dreams stay on this page. If you speak, the recording goes to Cloudflare to be turned into text. We don\'t save either.': '<span id="dream-sample">这是示例，请改成您自己的梦。</span>打字的内容只留在这个页面。若用语音，录音会传给 Cloudflare 转成文字。我们两者都不保存。',
    "Dream numbers don't improve your odds. An Ordinary ticket has about a 1 in 54 chance of matching 3 or more.": '梦境号码不会提高您的中奖机会。普通投注对中 3 个或以上号码的机会都约为 54 分之 1。',
    'The symbols in your dream': '您梦中的意象', "Remove anything that wasn't in your dream, or add what we missed. The numbers change with it.": '梦里没有的可以移除，遗漏的可以补上，号码会随之改变。', 'Add a symbol': '加入意象', 'Do dream numbers win?': '梦境号码会中奖吗？',
    'Some people have won with them. In 2022 a man won the Sports Toto 4D jackpot in Malaysia, about RM22.8 million, with <a href="https://mustsharenews.com/?p=379860">two numbers he saw in a nightmare</a>. But winners make the news, and the many dream tickets that lost don\'t. Winners\' stories alone can\'t show whether dreams help.': '确实有人中过。2022 年，马来西亚一名男子凭<a href="https://mustsharenews.com/?p=379860">噩梦中看到的两组号码</a>赢得 Sports Toto 4D 积宝约 2280 万令吉。但中奖的人会上新闻，许多没中的梦境彩票却没人报道。单凭中奖者的故事，看不出梦是否有帮助。',
    'We have no record of dreams saved before each draw, so past results can\'t test this either. We did check our rules with 209,600 made-up dreams on 1,048 past draws: about 18.9 wins per 1,048 tickets, against 19.5 expected by chance. Only real dreams saved before their draws can be a fair test.': '我们没有开彩前保存的梦境记录，所以过往结果也无法验证。我们用 209,600 个虚构的梦，在 1,048 期过往开彩中检验了这套规则：每 1,048 注约中 18.9 次，而单凭运气预计为 19.5 次。只有在开彩前保存的真实梦境，才算公平的测试。',
    'Where the numbers come from': '号码的来源', 'Numbers you saw': '您看到的数字', 'These come first. Long ones are cut into pairs, and a pair above 49 becomes its two digits, so 1592 gives 15, 9 and 2.': '优先采用。较长的数字每两位一组，大于 49 的拆成两个单数，例如 1592 得出 15、9 和 2。',
    '<span lang="zh">花会</span> Hua Hoey': '花会', 'A 36-number lottery played in the Straits Settlements. An <a href="https://archive.org/details/biostor-283387">1880s article</a> recorded which dreams called for which number, and which numbers to play together.': '海峡殖民地时期流行的 36 号彩票。一篇 <a href="https://archive.org/details/biostor-283387">1880 年代的文章</a>记载了什么梦对应什么号码，以及哪些号码该一起买。',
    'Other dream numbers': '其他梦境号码', 'Next come the animal numbers of the <a href="https://www.sanook.com/campus/1395397/">Lao lottery</a> and the <a href="https://www.napolike.it/il-significato-dei-numeri-della-smorfia-napoletana-dall1-al-50">Neapolitan Smorfia</a>. We use only their numbers up to 49.': '其次是<a href="https://www.sanook.com/campus/1395397/">老挝彩票</a>的动物号码和<a href="https://www.napolike.it/il-significato-dei-numeri-della-smorfia-napoletana-dall1-al-50">那不勒斯解梦书 Smorfia</a>。我们只用其中 49 以内的号码。',
    '<span lang="zh">周公解梦</span> Meanings': '周公解梦', 'Lines from the <a href="https://www.secretchina.com/news/b5/2009/08/17/306039.html">classical Zhou Gong dream book</a>, with our own translation. It gives omens, not numbers.': '取自<a href="https://www.secretchina.com/news/b5/2009/08/17/306039.html">古本《周公解梦》</a>的原句。书中只有吉凶，没有号码。',
    'Our own rules': '我们自订的规则', 'Turning symbols into one ticket is our choice, not tradition. Each symbol gives one number, then a second. Hua Hoey partners and Hetu element numbers fill any gaps. People with similar dreams can get the same ticket, and would share a prize.': '把意象化为一注号码是我们的做法，并非传统。每个意象先给一个号码，再给第二个，不足时以花会的搭配号码和河图五行数补上。做相似梦的人可能得到同一注号码，中奖时便要平分奖金。',
    [`This is for fun, not betting advice, and it isn't connected to Singapore Pools. ${helpEn}`]: `仅供娱乐，不是投注建议，也与新加坡博彩公司（Singapore Pools）无关。${helpZh}`,
    'Your 八字': '我的八字', 'Four Pillars, 大运 and 流年': '四柱、大运与流年',
    'Your 八字, or Four Pillars, are eight characters for the year, month, day and hour you were born. We set them, your 大运 and the 流年 against the 八字 of each draw, so the element you favour can change from draw to draw.': '八字又称四柱，以八个字代表您出生的年、月、日、时。我们会把您的八字、大运和流年与每期开彩时辰的八字对照，因此每期的喜用五行可能不同。',
    'Male or female': '男或女', 'Choose': '请选择', 'Male': '男', 'Female': '女', 'Leave out my 大运': '不计算大运', 'By tradition, 大运 runs forwards or backwards depending on this.': '传统上，大运的顺行或逆行由此决定。',
    'Date of birth': '出生日期', 'Time of birth': '出生时间', "I don't know the time": '我不知道出生时间', 'Show my 八字': '排出我的八字',
    'Your birth date and time stay in this browser. If you press Save, we keep only the eight characters and when your 大运 begins, and other members can\'t see them. <a href="privacy.html">What we store</a>': '您的出生日期和时间只留在这个浏览器中。按下保存后，我们只保存这八个字和起运时间，其他会员看不到。<a href="privacy.html">我们保存什么</a>',
    'Use the Western calendar date and the time on the clock in Singapore. Some 八字 masters adjust the clock to the Sun, which can change the hour pillar.': '请使用公历日期和新加坡的钟表时间。有些命理师会按太阳位置校正时间，时柱可能因此不同。',
    'What happens to your birth date and time': '您的出生日期和时间会怎样处理',
    "If you use Your 八字, your browser turns your birth date and time into eight characters. The date and time are never sent to us. If you press Save, we store the eight characters and, if you include 大运, its first month and direction. These can still point to a birth date, and to whether you chose male or female, so other members can't see them. After each draw, our update reads them to work out the numbers for methods that use your 八字. You can remove them at any time on the methods page, which also retires those methods.": '使用“我的八字”时，您的浏览器会把出生日期和时间化为八个字，日期和时间绝不会传给我们。按下保存后，我们会保存这八个字；如果您加入大运，也会保存起运月份和顺逆方向。这些资料仍可能推算出出生日期，以及您选择的是男或女，因此其他会员看不到。每次开彩后，我们的更新程序会读取这些资料，为使用八字的方法计算号码。您随时可以在“我的方法”页面移除，使用八字的方法也会同时停用。',
    // forum
    'Members\' forum': '会员论坛', 'Members\' forum at TOTO Prediction': 'TOTO 预测会员论坛', 'Forum': '论坛', 
    'Swap ideas about methods, dreams and 八字, and suggest what the agent should test next. <strong>No method has shown it can beat chance.</strong>': '交流选号方法、解梦与八字，也可以建议智能体下一步测试什么。<strong>至今没有任何方法证明能胜过运气。</strong>',
    'The forum isn\'t open yet': '论坛尚未开放', 'Members can post': '会员可以发帖', 'Log in or join to start a topic. It\'s free, and others see only your username.': '登录或加入后即可发起话题。完全免费，其他人只会看到您的用户名。', 'Log in or join to reply': '登录或加入后回复',
    'Topics': '话题', 'Start a topic': '发起话题', 'Show more topics': '显示更多话题', 'All topics': '全部话题', 'Section': '分区', 'Title': '标题', 'Your post': '内容', 'Post topic': '发布话题', 'Cancel': '取消', 'Show more replies': '显示更多回复', 'Your reply': '您的回复', 'Post reply': '发布回复',
    'Forum rules': '论坛守则', 'Pinned': '置顶', 'To check': '待查看', 'Posts to check': '待查看的帖子', 'No advertising and nothing off-topic. Breaking a rule means a ban.': '严禁广告和离题内容，违规者会被禁言。', 'No advertising and nothing off-topic. <a href="#rules">Read the rules</a>': '严禁广告和离题内容。<a href="#rules">阅读守则</a>',
    '<strong>No advertising.</strong> No selling, promotions, loans, betting services, paid tips or invitations to other groups.': '<strong>严禁广告。</strong>不可推销、宣传、放贷、提供投注服务、售卖贴士，或邀请他人加入其他群组。',
    '<strong>Stay on topic.</strong> Talk about TOTO, 4D, ways of picking numbers, dreams, 八字 and other traditions, or this website.': '<strong>紧扣主题。</strong>只谈 TOTO、4D、选号方法、解梦、八字与其他传统术数，或本网站。',
    '<strong>Be kind.</strong> No insults, threats or hateful posts.': '<strong>友善待人。</strong>不可侮辱、威胁或发表仇恨言论。',
    '<strong>Protect privacy.</strong> No links, phone numbers, email addresses or personal details.': '<strong>保护隐私。</strong>不可张贴链接、电话号码、电邮地址或个人资料。',
    "A bot reads every post. If a post breaks a rule, it is hidden and its author can't post for 1 day. The second time it's 7 days, and after that 30 days each time. If it isn't sure, a moderator decides.": '每则帖子都会由机器人检查。违规帖子会被隐藏，作者 1 天内不能发帖；第二次为 7 天，之后每次 30 天。机器人不确定时，由版主决定。',
    'Think the bot got it wrong? Write to <a href="mailto:support@tiobehpio.com">support@tiobehpio.com</a>.': '如果您认为机器人判断有误，请电邮至 <a href="mailto:support@tiobehpio.com">support@tiobehpio.com</a>。',
    // privacy
    'What happens to forum posts': '论坛帖子如何处理', "To keep out advertising and off-topic posts, a bot reads each forum post. The post, with its topic, goes through our Supabase service to a Gemma AI model at OpenRouter and Google, or at Cloudflare if they are busy. Those companies may keep it for a while under their own terms. Your username, email address and 八字 are not sent. We store the bot's decision and any ban on your account.": '为防止广告和离题内容，机器人会检查每则论坛帖子。帖子连同所属话题会经我们的 Supabase 服务传给 OpenRouter 和 Google 的 Gemma AI 模型，繁忙时则传给 Cloudflare。这些公司可能按各自条款保留一段时间。您的用户名、电邮地址和八字不会传送。我们会保存机器人的判断，以及您账户的禁言记录。',
    "You only need an account to add methods. Reading the site and using the dream page don't need one.": '只有加入自己的方法才需要账户，浏览网站和使用解梦页面都不需要。', 'What we store': '我们保存什么',
    'Your email address, how you signed in, and, if you use Google or Facebook, the basic profile they share, such as your name and picture. We also store your username, your methods with their numbers and scores, your gut feeling picks, your 八字 if you save it, your forum posts and reports, and how many chat messages you sent each day.': '您的电邮地址、登录方式；如果您使用 Google 或 Facebook 登录，还包括它们提供的基本资料，例如姓名和头像。我们也保存您的用户名、您的方法及其号码和得分、您的直觉选号、您选择保存的八字、您在论坛的帖子和举报，以及您每天发送的聊天信息数量。',
    'While you are logged in, your browser keeps your login, username, email address and net score, to show under your name. Logging out removes them. It also remembers the language you choose.': '登录期间，您的浏览器会保留登录状态、用户名、电邮地址和净得分，退出登录后便会移除。浏览器也会记住您选择的语言。',
    'What others can see': '其他人能看到什么', "If you reach the top 3, everyone sees your username, the method's name and its score. Anyone can read the forum, with the username of whoever wrote each post. Nobody else sees your email address, your 八字, your gut feeling picks or your method's settings. The gut feeling test shows only totals, without names.": '如果您进入前三名，所有人都会看到您的用户名、方法名称和得分。任何人都可以阅读论坛，并看到每则帖子作者的用户名。其他人看不到您的电邮地址、八字、直觉选号或方法设定。直觉测试只显示总数，不显示姓名。',
    'What happens to chat messages': '聊天信息如何处理', "An AI model called Gemma writes the agent's replies. Your messages go through our Supabase service to OpenRouter and Google, or to Cloudflare if they are busy. We don't save them, but those companies may keep them for a while under their own terms. We don't send your name, email address or 八字. Please don't include personal details.": '智能体的回复由名为 Gemma 的 AI 模型撰写。您的信息会经我们的 Supabase 服务传给 OpenRouter 和 Google；如果它们繁忙，则传给 Cloudflare。我们不保存这些信息，但这些公司可能按各自条款保留一段时间。我们不会传送您的名称、电邮地址或八字。请勿填写个人资料。',
    'What happens when you speak a dream': '语音说梦如何处理', "Your browser asks before it uses the microphone. The recording passes through our Supabase service to Cloudflare, whose Whisper model turns it into text, and the text comes back to your page. We don't save the recording or the text. Typed dreams never leave your browser. If you combine a dream with your saved 八字, that happens in your browser too.": '浏览器会先征求您同意才使用麦克风。录音经我们的 Supabase 服务传给 Cloudflare，由其 Whisper 模型转成文字后送回您的页面。我们不保存录音或文字。打字描述的梦不会离开您的浏览器。梦境与您已保存的八字结合，也只在浏览器中进行。',
    'Who handles the data': '谁处理这些数据', "Supabase stores accounts, scores and forum posts. Resend delivers sign-in emails. GitHub hosts the pages, and Google supplies the fonts. We use your data only to run this site. We don't sell it or show adverts.": 'Supabase 保存账户、得分和论坛帖子，Resend 发送登录电邮，GitHub 托管网页，Google 提供字体。我们只为运营本网站使用您的数据，不会出售，也不展示广告。',
    'Deleting your data': '删除您的数据', 'Press Delete my account on the <a href="account.html">Your account</a> page. That removes your account, 八字, methods, scores, gut feeling picks, forum posts and message counts from our database straight away. Totals in the gut feeling test still count your past matches, without your name or numbers. If others replied to a topic you started, their replies stay, without your words or username. Backups and email delivery logs at the companies above can take longer to clear.': '在<a href="account.html">我的账户</a>页面按“删除我的账户”，您的账户、八字、方法、得分、直觉选号、论坛帖子和信息数量会立即从我们的数据库删除。直觉测试的总数仍会计入您过去对中的个数，但不含您的姓名或号码。如果有人回复过您发起的话题，他们的回复会保留，但不会再有您的文字或用户名。上述公司的备份和电邮发送记录可能需要更长时间才能清除。',
    'Questions about your data': '关于您的数据', 'To ask a question, or to get a copy or a correction of your data, write to <a href="mailto:support@tiobehpio.com">support@tiobehpio.com</a>.': '如有疑问，或想索取、更正您的数据，请电邮至 <a href="mailto:support@tiobehpio.com">support@tiobehpio.com</a>。'
  };
  // Sentences written by the agent (agent/recipes.py, agent/update.py) and by the member database.
  const SAID = [
    [/^Own formula: /, '自创公式：'],
    [/All methods weighted equally/, '所有方法权重相同'], [/Favours methods that win more often, memory of about ([\d.]+) draws, strength ([\d.]+)/, '偏重较常中奖的方法，记忆约 $1 期，强度 $2'],
    [/Favours methods that match more numbers, memory of about ([\d.]+) draws, strength ([\d.]+)/, '偏重对中较多号码的方法，记忆约 $1 期，强度 $2'], [/; family weights: statistics ([\d.]+), metaphysics ([\d.]+), sky ([\d.]+)/, '；各类权重：统计 $1，玄学 $2，天象 $3'],
    [/Favours methods that match more digits, memory of about ([\d.]+) draws, strength ([\d.]+)/, '偏重对中较多数字的方法，记忆约 $1 期，强度 $2'], [/^No pick was saved before this draw, so it was not scored\.$/, '这一期开彩前没有保存选号，因此不计分。'],
    [/; Plum Blossom check/, '；梅花易数检验'], [/; BaZi check/, '；八字检验'],
    [/Challenger (\d+) became version (\d+): (\d+) wins in (\d+) unseen draws against (\d+)\./, '挑战者 $1 成为第 $2 版：在 $4 期未见过的开彩中赢 $3 次，对手赢 $5 次。'], [/Challenger (\d+) was dropped: (\d+) wins in (\d+) unseen draws\./, '挑战者 $1 被淘汰：在 $3 期未见过的开彩中赢 $2 次。'],
    [/Tried 20 new recipes\. The best became challenger (\d+) and now has to prove itself on future draws\./, '尝试了 20 种新配方，最好的成为挑战者 $1，还须在今后的开彩中证明自己。'], [/Tried 20 new recipes\. None beat the current challengers on past draws\./, '尝试了 20 种新配方，在过往开彩中都没有胜过现有的挑战者。'],
    [/^Use (\d+) to (\d+) characters\.$/, '请使用 $1 至 $2 个字符。'], [/^Names can't contain links.*$/, '名称不能包含链接、电邮地址或特殊符号。'], [/^Please sign in\.$/, '请先登录。'], [/^You must be 18 or older\.$/, '您必须年满 18 岁。'], [/^That name is taken\.$/, '这个名称已有人使用。'],
    [/^Use only letters, numbers.*$/, '只可使用英文字母、数字、下划线或汉字，不可有空格。'], [/^Use 3 to 20 characters, or.*$/, '请使用 3 至 20 个字符；含汉字的名称至少 2 个。'], [/^That name is reserved.*$/, '这个名称已保留，请另选一个。'], [/^Please choose a username first\.$/, '请先选一个用户名。'],
    [/^Links and email addresses aren't.*$/, '这里不能张贴链接或电邮地址。'], [/^Phone numbers aren't.*$/, '这里不能张贴电话号码。'], [/^This topic isn't here any more\.$/, '这个话题已不存在。'], [/^This topic is closed to replies\.$/, '这个话题已不能回复。'], [/^This account can't post.*$/, '此账户目前不能发帖。'],
    [/^Please wait a few seconds between posts\.$/, '请隔几秒再发帖。'], [/^That's 40 posts in a day.*$/, '您一天内已发 40 则帖子，请稍后再试。'], [/^That's 5 new topics in a day.*$/, '您一天内已发起 5 个话题，请稍后再试。'], [/^You've already posted this\.$/, '您已发过相同内容。'], [/^Please choose a section\.$/, '请选择分区。'],
    [/^Post not found\.$/, '找不到这则帖子。'], [/^You can't report more posts today\.$/, '您今天不能再举报帖子。'], [/^Only a moderator can do this\.$/, '只有版主可以这样做。'], [/^This account can't be banned\.$/, '不能禁言此账户，或它已被禁言。'],
    [/^The agent is busy\. .*/, '智能体正忙，请一分钟后再试，或直接用表格设定。'],
    [/^Choose 6 different numbers from 1 to 49\.$/, '请从 1 至 49 选 6 个不同的号码。'], [/^This draw is closed\.$/, '这一期已截止。'], [/^Your numbers for this draw are already locked\.$/, '您这一期的号码已经锁定。'],
    [/^Please save your 八字 first\.$/, '请先保存您的八字。'], [/^These pillars aren't valid\.$/, '这组四柱无效。'], [/^Please choose a display name first\.$/, '请先选一个显示名称。'], [/^This method has a setting we don't recognise\.$/, '这个方法有我们无法识别的设定。'], [/^You already have 3 methods\. Retire one first\.$/, '您已有 3 个方法，请先停用一个。'], [/^That's 10 new methods this week.*$/, '您本周已新增 10 个方法，请稍后再试。'], [/^Method not found\.$/, '找不到这个方法。'],
    [/^Please keep each message under 1,000 characters\.$/, '每条信息请少于 1,000 个字符。'], [/^The agent can't answer right now\..*$/, '智能体暂时无法回答，您仍可用表格设计方法。'], [/^That's all the messages for today.*$/, '今天的信息数量已用完，您仍可用表格设计方法。'],
    [/^Token has expired or is invalid$/, '验证码错误或已过期。'], [/^For security purposes, you can only request this after (\d+) seconds?\.?$/, '为安全起见，请在 $1 秒后再试。'], [/^email rate limit exceeded$/i, '发送的电邮过多，请稍后再试。']];
  const tr = s => LANG === 'zh' ? SAID.reduce((t, [a, b]) => t.replace(a, b), String(s)) : s;

  const attributes = el => { for (const a of ['aria-label', 'placeholder']) { const v = el.getAttribute(a); if (PAGE[v]) el.setAttribute(a, PAGE[v]); } };
  function turn(el) {
    if (el.matches('script,svg')) return;
    attributes(el);
    const whole = PAGE[el.innerHTML.trim()];
    if (whole) return void (el.innerHTML = whole);
    for (const n of el.childNodes) if (n.nodeType === 1) turn(n); else if (n.nodeType === 3 && PAGE[n.data.trim()]) n.data = n.data.replace(n.data.trim(), PAGE[n.data.trim()]);
  }

  // Both languages by name, with the current one lit. One click anywhere on it slides the light across and switches the page.
  function button() {
    const other = L('zh', 'en'), b = document.createElement('button'), still = matchMedia('(prefers-reduced-motion: reduce)').matches;
    b.type = 'button'; b.className = 'tongue'; b.lang = other;
    b.title = L('切换到中文', 'Switch to English'); b.setAttribute('aria-label', b.title);
    b.innerHTML = `<span lang="en"${LANG === 'en' ? ' class="on"' : ''}>EN</span><span lang="zh-Hans"${LANG === 'zh' ? ' class="on"' : ''}>中文</span>`;
    const go = () => {
      let kept = false; try { localStorage.setItem('toto-lang', other); kept = localStorage.getItem('toto-lang') === other; } catch {}
      if (kept && !location.search) location.reload(); else location.href = location.pathname + (kept ? '' : '?lang=' + other) + location.hash;
    };
    b.addEventListener('click', () => {
      if (b.classList.contains('spin')) return;
      b.classList.add('spin'); setTimeout(go, still ? 0 : 260);
    });
    // Going back can show the old page with its button still switched.
    addEventListener('pageshow', e => { if (e.persisted) location.reload(); });
    document.querySelector('.site').append(b);
  }
  // Runs at the end of each page, before the page's own scripts.
  function page() {
    try { if (LANG === 'zh') { document.title = PAGE[document.title] || document.title; turn(document.body); } button(); }
    finally { document.documentElement.classList.remove('turning'); }
  }
  return {page, tr};
})();
