---
title: "Using the Licences portal"
description: "Ask for a licence in six steps, follow it to approval and signing, and download the file."
---

The Licences portal, https://licenses.oneofficeautomation.com, is where licences are asked for, approved and
delivered. Customers' contacts, partners (for their customers) and our staff use the same steps.

## Create a licence

Open **Licences > Create a licence** in the menu (also a tile on the home page, the button on the requests list, and
**Renew or change** on a licence's page). Six short steps, with an "About this step" panel on each:

1. **Customer:** only the customers you may ask for are listed.
2. **What you need:** a new licence, a renewal, more seats, a trial extension or an edition change. For a renewal or
   a change, choose the licence it replaces; its terms fill in the next steps.
3. **Edition:** which features One CommandCenter switches on.
4. **Seats:** Developer, Citizen Developer, Attended Runner, Unattended Runner and the others, each counted on its own.
5. **Dates:** the start, the length (1 month to 3 years) or an end date, the grace days, and the install id. Leave
   the install id empty for a licence that works on any installation; to tie it to one, copy it from
   **Manage > Licenses** in that One CommandCenter (`OOA-XXXX-XXXX-XXXX-XXXX`).
6. **Review:** every answer with **Change**, notes for the licence file and a message for the licence team.

Nothing is sent before the last step. A wizard you leave is kept for 30 days under **Not finished yet**.

## Follow it

The progress page shows **Sent, Approved, Signed, Downloaded** and moves on by itself:

- **Approved:** a licence manager checks the terms. You get an e-mail when it is approved, or why it was declined.
- **Signed:** the licence team signs the file on their signing computer.
- **Downloaded:** download the `.lic` file from the progress page or the licence's page; its SHA-256 is shown.

Then an administrator installs it in One CommandCenter
([install a licence](../user-guide/06-administrators-guide.md#licences-and-seats)).

## Renew, add seats or change edition

Open the licence and choose **Renew or change**. The new file replaces the old one when it is installed; seats
already given stay.

## For partners

You see the customers whose partner code is your company, and can ask for licences for them.

## If something goes wrong

- **"There is no customer account you may create a licence for":** your e-mail is not a contact of an active
  customer. Ask the licence team to add it.
- **Stuck at Approved:** the licence team signs approved requests in batches; it moves on by itself.
