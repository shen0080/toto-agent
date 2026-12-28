# New angles: plan fixed before any result was seen (28 Dec 2026)

Every earlier method picked a formula first and asked if it predicts the next draw. These start from other questions.
Draws 4143 and later are not used anywhere here.

**Angle 1. Is there any structure, of any shape?** Ten tests with no prediction formula. Each result is compared with 1,000 fake
random histories of the same length. Two data sets: 6/49 draws 2995-4142, and the older
45-ball draws. That makes 20 tests. A find needs a test with p < 0.0025 (0.05 / 20) in one set AND p < 0.05 in the other.
1. hidden_states: largest common pattern among draws (top eigenvalue), as if machines or ball sets were switched in secret
2. change_point: biggest before/after change in ball frequencies, at any date
3. any_lag: largest excess or shortage of repeats between draws k apart, k = 1 to 200
4. any_rhythm: strongest cycle of any length in any ball
5. compression: how small the draws compress with LZMA
6. near_twins: pairs of draws sharing 5 or 6 numbers
7. shape: gaps between the sorted numbers, compared with chance
8. spread: variance of draw totals
9. extra_ball: distance from the additional number to its nearest main number
10. learned_judge: a trained model tries to tell real draws from fake ones by their shape
Power check: the same tests on fake draws with secret ball sets planted.

**Angle 2. The players.** Winner counts and prize money show how popular each draw's numbers were with the crowd.
Learn each number's popularity on draws 3832-4038, then forecast crowd winners on 4039-4142, unseen.
A find needs forecast correlation with p < 0.01 (permutation) on the unseen draws.

**Angle 3. The prize pool.** Using the popularity found, estimate what a $1 ticket is worth for crowd favourites, average
tickets and unpopular tickets, at different jackpot sizes.
