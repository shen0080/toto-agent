"""The agent's weekly forum thread: one topic for the week's Singapore TOTO and 4D draws, and a reply with each result.

Runs after every update, reads site/data.json and site/4d.json, and needs SUPABASE_URL and SUPABASE_SECRET_KEY (does nothing without them).
Safe to repeat: every post has a slot, such as week:2027-01-04 or toto:4249, and the database never takes the same slot twice.
Only fixed wording and the saved record go in; no AI writes these posts. python agent/weekly_thread.py --show prints them instead.
"""
import datetime as dt, json, os, sys
import database as DB
from update import ROOT, SGT, draw_time

FIRST = dt.date(2027, 1, 4)                              # the first Monday with a weekly thread
OWN_TOPIC = {'toto:4248': 'topic:toto:4248'}             # a draw with a topic of its own, started by Jerry
DAY = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday']
MONTH = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December']
GAME = dict(toto=('TOTO', '多多'), four=('4D', '万字票'))
# One a week, in turn. They are about stories and habits, never about buying more.
ASK = [("Which outlet is your lucky one, and what makes it lucky?", "你最旺的投注站是哪一家？为什么觉得它旺？"),
       ("What is the closest you ever came to a big win?", "你离大奖最近的一次，是差在哪里？"),
       ("Who in your family is the number expert, and what is their method?", "你家里谁是“号码专家”？他有什么方法？"),
       ("What is the strangest place you ever got a number from?", "你从最奇怪的地方得到过什么号码？"),
       ("Which number will you never choose, and why?", "哪个号码你死也不选？为什么？"),
       ("If you won first prize, who would you tell first? Or nobody?", "如果中了头奖，你会先告诉谁？还是谁都不说？"),
       ("Did a dream ever give you a number that really came out?", "有没有哪个梦给你的号码，后来真的开了？"),
       ("Same numbers every week, or new ones each time?", "你是每期守同一组号码，还是每次都换？")]


def en(d): return f'{DAY[d.weekday()]} {d.day} {MONTH[d.month-1]}'
def zh(d): return f"{d.month} 月 {d.day} 日（星期{'一二三四五六日'[d.weekday()]}）"
def monday(d): return d-dt.timedelta(days=d.weekday())
def money(x): return f"{'-' if x < 0 else '+' if x > 0 else ''}${abs(x):,.0f}"
def nums(t, sep=', '): return t if isinstance(t, str) else sep.join(map(str, t))


def upcoming(sites, now, week):
    """The saved picks for draws of this week that haven't closed, as (date, game, numbers), soonest first."""
    out = []
    for g, s in sites.items():
        n = s.get('next')
        if n:
            d = dt.date.fromisoformat(n['date'])
            if monday(d) == week and now < draw_time(d)-dt.timedelta(minutes=30): out.append((d, g, n['tickets']['agent']))
    return sorted(out, key=lambda x: x[:2])


def lines(up, lang):
    if lang: return '\n'.join(f"- {GAME[g][1]}，{zh(d)}：{nums(t, '、')}" for d, g, t in up)
    return '\n'.join(f'- {GAME[g][0]}, {en(d)}: {nums(t)}' for d, g, t in up)


def opening(sites, now):
    """This week's topic, or None when there is nothing to show yet."""
    week = monday(now.date()); up = upcoming(sites, now, week)
    if week < FIRST or not up: return None
    end = week+dt.timedelta(days=6); q = ASK[(week-FIRST).days//7 % len(ASK)]
    span = f'{week.day} to {end.day} {MONTH[end.month-1]}' if week.month == end.month else f'{week.day} {MONTH[week.month-1][:3]} to {end.day} {MONTH[end.month-1][:3]}'
    span_zh = f'{week.month}月{week.day}日至{end.month}月{end.day}日'
    body = f"""New week, new draws! The agent has locked in its next numbers and can't change them:

{lines(up, 0)}

What are yours, and where did they come from? If you type a few 4D numbers, put a comma between them.

After each draw I'll reply here with the winning numbers and how the agent did, win or lose.

Question of the week: {q[0]}

No need to buy anything to join in. The agent plays with pretend money, and no method here has beaten luck.

新的一周，新的开彩！智能体已锁定接下来的号码，不能再改：

{lines(up, 1)}

你的号码是什么？怎么来的？如果要写几个 4D 号码，请用逗号隔开。

每次开彩后，我都会在这里回复中奖号码和智能体的成绩，不论输赢。

本周一问：{q[1]}

参加不需要买票。智能体用的是模拟的钱，这里也没有任何方法赢过运气。"""
    return dict(p_slot=f'week:{week}', p_in=None, p_category='general', p_title=f'Draws of {span}: your numbers? / {span_zh}开彩：你选什么？', p_body=body)


def toto(h, live):
    hit = sorted(set(h['agent']) & set(h['win'])); k = len(hit); w = sorted(h['win'])
    e = f"Winning numbers: {nums(w)}. Additional number: {h['additional']}.\nThe agent chose {nums(h['agent'])} and got " + (f"{k} right ({nums(hit)})." if k else 'none right.')
    z = f"中奖号码：{nums(w, '、')}，特别号码：{h['additional']}。\n智能体选了 {nums(h['agent'], '、')}，" + (f"中了 {k} 个（{nums(hit, '、')}）。" if k else '一个都没中。')
    if h['net'] is None: return e+' It won a prize, and the amount will be on the Results page.', z+'它中了奖，奖金会公布在成绩页。'
    a = live['agent']; tail = ('', '') if a['waiting'] else (f" So far: {money(a['net'])} after {a['draws']} live {'draw' if a['draws'] == 1 else 'draws'}.", f"至今 {a['draws']} 期，累计 {money(a['net'])}。")
    return e+f" On a pretend $1 bet, that is {money(h['net'])}."+tail[0], z+f"以模拟的 $1 投注计算，这期 {money(h['net'])}。"+tail[1]


def four(h, live):
    r, b, a = h['result'], h['bets']['big'], live['big']['agent']; x = h['agent']; net = b['prize']-b['cost']
    where = next(((e, z) for e, z, hit in (('first prize', '头奖', x == r['first']), ('second prize', '二奖', x == r['second']), ('third prize', '三奖', x == r['third']), ('a starter prize', '入围奖', x in r['starter']), ('a consolation prize', '安慰奖', x in r['consolation'])) if hit), None)
    e = f"First prize {r['first']}, second prize {r['second']}, third prize {r['third']}.\nThe agent chose {x}. " + (f'It won {where[0]}!' if where else "It didn't come out.")
    z = f"头奖 {r['first']}，二奖 {r['second']}，三奖 {r['third']}。\n智能体选了 {x}，" + (f'中了{where[1]}！' if where else '没有开出。')
    all_ = a['prizes']-a['spent']
    return (e+f" On a pretend $1 Big bet, that is {money(net)}. So far: {money(all_)} after {a['draws']} live {'draw' if a['draws'] == 1 else 'draws'}.",
            z+f"以模拟的 $1 大注计算，这期 {money(net)}。至今 {a['draws']} 期，累计 {money(all_)}。")


def replies(sites, now):
    """A reply for each scored draw of the last 7 days, oldest first. The running total is only right for the newest draw of a game, so
    a draw that has already been followed by another one is left out."""
    out = []
    for g, s in sites.items():
        h = s['history'][0] if s['history'] else None
        if not h or not h['counted']: continue
        d = dt.date.fromisoformat(h['date']); slot = f"{g}:{h['draw']}"; week = monday(d)
        if now.date()-d > dt.timedelta(days=7) or (week < FIRST and slot not in OWN_TOPIC): continue
        e, z = (toto if g == 'toto' else four)(h, s['live']); up = [] if slot in OWN_TOPIC else upcoming(sites, now, week)
        body = f'{GAME[g][0]} result, {en(d)}\n\n{e}'
        if up: body += f'\n\nNext numbers from the agent:\n{lines(up, 0)}'
        body += f"\n\nDid anybody get closer?\n\n{GAME[g][1]}成绩，{zh(d)}\n\n{z}"
        if up: body += f'\n\n智能体接下来的号码：\n{lines(up, 1)}'
        out.append((d, dict(p_slot=slot, p_in=OWN_TOPIC.get(slot, f'week:{week}'), p_category=None, p_title=None, p_body=body+'\n\n有谁比它更接近？')))
    return [x for _, x in sorted(out, key=lambda x: x[0])]


def posts(sites, now):
    """Results first, so that a new week's topic ends up on top."""
    return replies(sites, now)+[x for x in [opening(sites, now)] if x]


if __name__ == '__main__':
    show = '--show' in sys.argv
    if not show and not (os.environ.get('SUPABASE_URL') and os.environ.get('SUPABASE_SECRET_KEY')): sys.exit(print('member accounts are not set up yet'))
    sites = {}
    for g, f in (('toto', 'data.json'), ('four', '4d.json')):
        with open(os.path.join(ROOT, 'site', f)) as x: sites[g] = json.load(x)
    for p in posts(sites, dt.datetime.now(SGT)):
        if show: print(p['p_slot'], '->', p['p_in'], p['p_title'], '\n'+p['p_body'], '\n')
        elif DB.api('rpc/forum_agent', p): print('posted', p['p_slot'])
