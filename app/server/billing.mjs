// Stripe billing for Fundraise Premium (€249 / month, including the team; decision D3), copied from TrialAgents Outsource, following
// Pipeline's billing: Checkout for the first subscription, the customer portal for changes and
// cancellation, and webhook reconciliation that rereads the subscription from Stripe.
import {check} from './rules.mjs'

// One paid plan. Its name and lookup key are fixed before any Stripe object exists, so nothing is renamed later
// (Outsource had to rename Business to Team by hand). Free is the absence of a paid plan.
export const PLANS = {
  premium: {lookupKey: 'trialagents_fundraise_premium_eur_249_monthly_v1', amount: 24900, name: 'TrialAgents Fundraise Premium'},
}

export function stripeBilling({stripeRequest, stripeMode, priceId = () => null, origin = 'https://fundraise.trialagents.com'}) {
  async function api(path, form, idempotency) {
    const headers = form ? {'Content-Type': 'application/x-www-form-urlencoded'} : {}
    if (idempotency) headers['Idempotency-Key'] = idempotency
    const response = await stripeRequest(path, {method: form ? 'POST' : 'GET', headers, body: form ? new URLSearchParams(form) : undefined})
    check(response.ok, 'Billing provider unavailable', 503); return response.json()
  }
  // Lookup keys are account- and mode-specific; Checkout and the webhook resolve the same price.
  async function planPrice(mode, plan, createIfMissing = false) {
    const configured = priceId(mode, plan)
    if (configured) return configured
    const {lookupKey, amount, name} = PLANS[plan]
    const prices = await api('/prices?lookup_keys[]=' + lookupKey + '&limit=1')
    if (prices.data?.[0]?.id) return prices.data[0].id
    check(createIfMissing, 'Fundraise price unavailable', 503)
    const price = await api('/prices', {lookup_key: lookupKey, currency: 'eur', unit_amount: String(amount), 'recurring[interval]': 'month', 'product_data[name]': name,
      'product_data[metadata][fundraise_plan]': plan, 'metadata[fundraise_plan]': plan}, lookupKey + '-' + mode)
    check(price.id, 'Fundraise price unavailable', 503)
    return price.id
  }
  // The customer portal Manage billing opens: Fundraise's own configuration, so its headline, links and features are
  // Fundraise's (cancel at the end of the period, invoices, payment method, billing details), whatever the account's
  // default portal says. It is found again by its metadata, so it is created once per mode.
  const PORTAL = 'fundraise-portal-v1', portals = {}
  async function portalConfiguration(mode) {
    if (portals[mode]) return portals[mode]
    const list = await api('/billing_portal/configurations?active=true&limit=100')
    let config = list.data?.find(c => c.metadata?.fundraise_portal === PORTAL)
    if (!config) config = await api('/billing_portal/configurations', {
      'business_profile[headline]': 'Manage your TrialAgents Fundraise subscription',
      'business_profile[privacy_policy_url]': origin + '/privacy', 'business_profile[terms_of_service_url]': origin + '/terms',
      default_return_url: origin + '/?section=Billing',
      'features[customer_update][enabled]': 'true', 'features[customer_update][allowed_updates][0]': 'email',
      'features[customer_update][allowed_updates][1]': 'address', 'features[customer_update][allowed_updates][2]': 'tax_id',
      'features[payment_method_update][enabled]': 'true', 'features[invoice_history][enabled]': 'true',
      'features[subscription_cancel][enabled]': 'true', 'features[subscription_cancel][mode]': 'at_period_end',
      'metadata[fundraise_portal]': PORTAL}, PORTAL + '-' + mode)
    check(config?.id, 'Billing provider unavailable', 503)
    return (portals[mode] = config.id)
  }
  // The Stripe objects Fundraise needs, set up by code as Intel's billing configuration is: the Premium product and price
  // (found by lookup key, or created) and the portal configuration. Safe to run on every start; it creates nothing twice.
  async function setup() {
    const mode = stripeMode()
    if (!['test', 'live'].includes(mode)) return {mode, ready: false}
    const price = await planPrice(mode, 'premium', true)
    const p = await api('/prices/' + encodeURIComponent(price))
    check(p.active && p.currency === 'eur' && p.unit_amount === PLANS.premium.amount && p.recurring?.interval === 'month', 'Fundraise price is misconfigured', 503)
    return {mode, ready: true, price, portal: await portalConfiguration(mode)}
  }
  async function checkout(q, w, u, op, input = {}) {
    const mode = stripeMode()
    check(['test', 'live'].includes(mode), 'Fundraise billing is unavailable', 503)
    check(!w.stripe_mode || w.stripe_mode === mode, 'Billing environment mismatch', 409)
    if (op === 'billing.portal') {
      check(w.customer, 'No billing account yet', 409)
      return {url: (await api('/billing_portal/sessions', {customer: w.customer, configuration: await portalConfiguration(mode), return_url: origin + '/?section=Billing&workspace=' + w.id})).url}
    }
    const plan = input.plan
    check(plan in PLANS, 'Choose Premium')
    check(!w.subscription || w.suspended || new Date(w.paid_until) < new Date(), 'Change your plan in Billing', 409)
    const price = await planPrice(mode, plan, true)
    const p = await api('/prices/' + encodeURIComponent(price))
    check(p.active && p.currency === 'eur' && p.unit_amount === PLANS[plan].amount && p.recurring?.interval === 'month' && p.recurring?.interval_count === 1, 'Fundraise price is misconfigured', 503)
    let customer = w.customer
    if (!customer) {
      customer = (await api('/customers', {email: u.email, 'metadata[fundraise_workspace]': w.id}, 'fundraise-customer-' + mode + '-' + w.id)).id
      await q('UPDATE fundraise.workspace SET customer=$2,stripe_mode=$3 WHERE id=$1', [w.id, customer, mode])
    }
    if (w.checkout) {
      const current = await api('/checkout/sessions/' + encodeURIComponent(w.checkout))
      if (current.status === 'open' && current.metadata?.fundraise_plan === plan) return {url: current.url}
      if (current.status === 'complete' && !w.subscription) check(false, 'Payment is being confirmed. Refresh Billing shortly.', 409)
    }
    const existing = await api('/subscriptions?customer=' + encodeURIComponent(customer) + '&status=all&limit=100')
    check(!existing.data.some(s => s.metadata?.fundraise_workspace === w.id && !['canceled', 'incomplete_expired'].includes(s.status)), 'Manage the existing subscription in Billing', 409)
    const session = await api('/checkout/sessions', {mode: 'subscription', customer, 'line_items[0][price]': price, 'line_items[0][quantity]': '1',
      'metadata[fundraise_workspace]': w.id, 'metadata[fundraise_plan]': plan, 'subscription_data[metadata][fundraise_workspace]': w.id,
      success_url: origin + '/?section=Billing&workspace=' + w.id, cancel_url: origin + '/?section=Billing&workspace=' + w.id},
    'fundraise-checkout-' + mode + '-' + w.id + '-' + plan + '-' + (w.checkout ?? 'first'))
    await q('UPDATE fundraise.workspace SET checkout=$2 WHERE id=$1', [w.id, session.id])
    return {url: session.url}
  }
  // Called only after the route verifies the raw Stripe signature.
  async function webhook(db, event) {
    const object = event.data?.object, w = object?.metadata?.fundraise_workspace
    if (!w) return false
    const mode = event.livemode ? 'live' : 'test'
    if (mode !== stripeMode()) return true
    if (!['customer.subscription.created', 'customer.subscription.updated', 'customer.subscription.deleted', 'checkout.session.completed'].includes(event.type)) return true
    await db.transaction(async q => {
      const [row] = await q('SELECT * FROM fundraise.workspace WHERE id=$1 FOR UPDATE', [w])
      check(row && row.customer === object.customer && row.stripe_mode === mode, 'Billing mapping unavailable', 503)
      const seen = await q('INSERT INTO fundraise.stripe_event VALUES($1,$2) ON CONFLICT DO NOTHING RETURNING id', [mode, event.id])
      if (!seen.length) return
      const prices = {premium: await planPrice(mode, 'premium')}
      const planOf = s => Object.keys(prices).find(k => s.items?.data?.some(i => i.price?.id === prices[k] && i.quantity === 1))
      const list = await api('/subscriptions?customer=' + encodeURIComponent(row.customer) + '&status=all&limit=100')
      const match = list.data.filter(s => s.metadata?.fundraise_workspace === w && planOf(s))
      const current = match.find(s => s.status === 'active') ?? match[0]
      const plan = current ? planOf(current) : null
      const expiry = current?.items.data.find(i => i.price.id === prices[plan])?.current_period_end ?? current?.current_period_end
      const verifiedUntil = current?.status === 'active' && expiry ? new Date(expiry * 1000) : null
      const active = Boolean(verifiedUntil && verifiedUntil > new Date())
      await q('UPDATE fundraise.workspace SET subscription=$2,plan=$3,paid_until=$4,suspended=$5 WHERE id=$1', [w, current?.id ?? null, plan ?? row.plan, verifiedUntil ?? row.paid_until, !active])
      await q("INSERT INTO fundraise.audit(workspace_id,actor,actor_name,source,action,details) VALUES($1,'stripe','Stripe','system','billing.updated',$2)", [w, JSON.stringify({active, plan, status: current?.status ?? 'inactive'})])
    })
    return true
  }
  return {checkout, webhook, setup}
}
