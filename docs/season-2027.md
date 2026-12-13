# Aces for Arian 2027

**July 10–11, 2027 at Dunlap High School** is the published tournament weekend. Only a published change to Tournament Saturday moves the event. Sunday follows automatically. The Tri-County and DHS checks stay in HQ.

## One-time setup

1. In the existing Google Apps Script project, set a long random `SEASON_KEY` under Project Settings → Script properties. Share it privately with the organizers who publish. Keep it out of Config, the repository, and the client bundle. The HQ PIN alone cannot publish season changes.
2. Update the existing web app with `apps-script/ops-write-back.js`. Preserve the project's existing tokens and deployment URL. Use Deploy → Manage deployments → Edit → New version. The new handler returns a numbered receipt for a successful save.
3. Deploy the Pages site and its Functions together. The original Config sheet needs its existing Key and Value headers. No new row is required up front. Without a season row, Home shows the July weekend, spring timeline and email signup. The 2026 archive remains available.
4. Open `/admin.html` with HQ access and choose **2027 Season**. Test the preview at several dates. Previewing and checking off tasks never change the public site. The checklist stays on that browser.

## Operating calendar

All changes follow Peoria time. Each scheduled window needs a 2027 link and an explicit publish. The preview date only controls what you see in HQ.

| When | What to do |
| --- | --- |
| January | [Contact Tri-County Tennis](https://tricountytennis.com/contact/) about singles, doubles and shared courts. Check DHS availability for July 10–11. |
| By March 1 | Test the new Google Doc or Google Form with a student account. Select **Schedule for March 1 – April 9**, add the application link and publish. Share the application with DHS. |
| April 9 | The site keeps the application link through Friday, then switches to review at midnight. Close submissions at the source as well. |
| April 10–25 | Review applications privately. The site links to past recipients. |
| Late April or early May | Coordinate with DHS Awards Night. Once names are approved for release, select **Publish recipients**, enter one public name per line and publish. |
| By May 1 | Recheck Tri-County dates and the DHS court reservation. Only change the tournament Saturday if the event actually moves. |
| May 24 | Schedule the tournament registration Google Form or open it manually. Check the public page before emailing subscribers. |
| Tournament week | Close registration when the field is set. Link a separate, view-only Google Sheet with approved public draws and scores. |
| July 10–11 and afterward | The registration link disappears at the start of Saturday. The scores link becomes the 2027 results link after Sunday. Publish champions there and update the scholarship meter from Payments. |

## Publication and privacy

- **Publish 2027 season** updates only the `season2027` value in Config. Scheduled links are readable in this public JSON immediately. Set response windows on the actual forms. The site controls which links it displays and never sends announcements automatically.
- Keep applications, transcripts, deliberations, unannounced names and contact information out of Config. Never use the private ops spreadsheet as a public results link.
- A confirmed update can take up to three minutes to reach an open page. On a stale revision or an uncertain receipt, check Config and reload after the cache clears before trying again. An older Apps Script returning generic success cannot confirm a season change.
- This panel leaves the 2026 roster, desk, scores, payments, merchandise pause and permanent results archive intact. The public 2027 season runs independently of day-of scoring. Prepare the 2027 ops feeds separately before using the desk for new entrants.
