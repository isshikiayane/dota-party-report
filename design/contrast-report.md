# 令牌对比度校验

源：`design/tokens.json`；阈值：WCAG 2.2 AA，普通文字 4.5:1。

| 主题 | 前景 | 背景 | 比值 | 结果 |
| --- | --- | --- | --- | --- |
| light | `--ink` #0F1419 | `--canvas` #F6F7F9 | 17.27:1 | 通过 |
| light | `--ink` #0F1419 | `--surface` #FFFFFF | 18.51:1 | 通过 |
| light | `--muted` #525E6E | `--canvas` #F6F7F9 | 6.15:1 | 通过 |
| light | `--muted` #525E6E | `--surface` #FFFFFF | 6.59:1 | 通过 |
| light | `--quiet` #5E6B7B | `--surface` #FFFFFF | 5.43:1 | 通过 |
| light | `--accent` #181D26 | `--canvas` #F6F7F9 | 15.77:1 | 通过 |
| light | `--on-action` #FFFFFF | `--action` #BF3226 | 5.68:1 | 通过 |
| light | `--positive` #147548 | `--canvas` #F6F7F9 | 5.34:1 | 通过 |
| light | `--negative` #B82E28 | `--canvas` #F6F7F9 | 5.66:1 | 通过 |
| light | `--ink` #0F1419 | `--selected` #EDF0F5 | 16.21:1 | 通过 |
| light | `--ink` #0F1419 | `--raised` #ECEFF3 | 16.05:1 | 通过 |
| light | `--muted` #525E6E | `--raised` #ECEFF3 | 5.72:1 | 通过 |
| light | `--quiet` #5E6B7B | `--canvas` #F6F7F9 | 5.07:1 | 通过 |
| light | `--canvas` #F6F7F9 | `--accent` #181D26 | 15.77:1 | 通过 |
| light | `--ink` #0F1419 | `--win-surface` #E5F5EC | 16.40:1 | 通过 |
| light | `--ink` #0F1419 | `--loss-surface` #FCECEB | 16.16:1 | 通过 |
| light | `--positive` #147548 | `--win-surface` #E5F5EC | 5.07:1 | 通过 |
| light | `--negative` #B82E28 | `--loss-surface` #FCECEB | 5.30:1 | 通过 |
| dark | `--ink` #F5F6F8 | `--canvas` #090B0E | 18.22:1 | 通过 |
| dark | `--ink` #F5F6F8 | `--surface` #11141A | 17.05:1 | 通过 |
| dark | `--muted` #9CA6B5 | `--canvas` #090B0E | 8.01:1 | 通过 |
| dark | `--muted` #9CA6B5 | `--surface` #11141A | 7.49:1 | 通过 |
| dark | `--quiet` #8893A4 | `--surface` #11141A | 5.93:1 | 通过 |
| dark | `--accent` #E6C27A | `--canvas` #090B0E | 11.60:1 | 通过 |
| dark | `--on-action` #FFFFFF | `--action` #C4382B | 5.32:1 | 通过 |
| dark | `--positive` #3DD68C | `--canvas` #090B0E | 10.50:1 | 通过 |
| dark | `--negative` #F26D6D | `--canvas` #090B0E | 6.74:1 | 通过 |
| dark | `--ink` #F5F6F8 | `--selected` #231F17 | 15.17:1 | 通过 |
| dark | `--ink` #F5F6F8 | `--raised` #1A1F28 | 15.28:1 | 通过 |
| dark | `--muted` #9CA6B5 | `--raised` #1A1F28 | 6.72:1 | 通过 |
| dark | `--quiet` #8893A4 | `--canvas` #090B0E | 6.34:1 | 通过 |
| dark | `--canvas` #090B0E | `--accent` #E6C27A | 11.60:1 | 通过 |
| dark | `--ink` #F5F6F8 | `--win-surface` #10291E | 14.30:1 | 通过 |
| dark | `--ink` #F5F6F8 | `--loss-surface` #2E1416 | 15.82:1 | 通过 |
| dark | `--positive` #3DD68C | `--win-surface` #10291E | 8.24:1 | 通过 |
| dark | `--negative` #F26D6D | `--loss-surface` #2E1416 | 5.85:1 | 通过 |

全部通过。
