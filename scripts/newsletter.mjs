// The email list and page counter. Kit keeps the addresses and sends a confirmation first, so the
// site itself stores none. Vercel Web Analytics counts page views without cookies.
export const newsletterAction = 'https://app.kit.com/forms/10329117/subscriptions';

export function newsletterForm(id, root = '') {
  return `<form class="newsletter" action="${newsletterAction}" method="post">
          <label for="${id}">Get the next experiment by email</label>
          <div class="newsletter-row">
            <input id="${id}" type="email" name="email_address" required autocomplete="email" placeholder="you@example.com">
            <button class="stamp" type="submit">Sign me up</button>
          </div>
          <p class="newsletter-note">One email when a new story goes up. Unsubscribe anytime. <a href="${root}privacy.html">Privacy</a></p>
        </form>`;
}

export const analytics = `<script>window.va = window.va || function () { (window.vaq = window.vaq || []).push(arguments); };</script>
  <script defer src="/_vercel/insights/script.js"></script>`;
