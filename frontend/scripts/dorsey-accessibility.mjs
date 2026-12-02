/** Bounded checks on the live DOM, suitable for CDP Runtime.evaluate.
 * Self-contained so callers can serialize the function. No field values,
 * selected labels, token contents, names or document text enter the report.
 * This complements human and assistive-technology testing; it is not WCAG
 * certification or a replacement for an accessible-name engine.
 */
export function auditDorseyAccessibility(doc = document, options = {}) {
  const scope = doc.querySelector(options.rootSelector || '.dorsey-workspace');
  if (!scope) return { status: 'NOT TESTED', reason: 'dorsey_scope_not_mounted', checks: 0, findings: [] };
  const findings = [], controls = [...scope.querySelectorAll('input:not([type=hidden]),select,textarea,button,summary,[role=button]')];
  const identify = node => ({ tag: node.tagName.toLowerCase(), id: node.id || null, type: node.getAttribute('type') || null, role: node.getAttribute('role') || null });
  const visible = node => {
    const style = doc.defaultView?.getComputedStyle(node);
    return node.getClientRects().length > 0 && style?.visibility !== 'hidden' && style?.visibility !== 'collapse' && !node.closest('[hidden],[inert],[aria-hidden="true"]');
  };
  const named = node => {
    if (node.getAttribute('aria-label')?.trim()) return true;
    const refs = (node.getAttribute('aria-labelledby') || '').trim().split(/\s+/).filter(Boolean);
    if (refs.length && refs.every(id => doc.getElementById(id)?.textContent.trim())) return true;
    if ([...(node.labels || [])].some(label => label.textContent.trim())) return true;
    if (node.matches('button,summary,[role=button]') && node.textContent.trim()) return true;
    if (node.matches('input[type=button],input[type=submit],input[type=reset]') && node.value.trim()) return true;
    return Boolean(node.getAttribute('title')?.trim());
  };
  let checked = 0;
  for (const node of controls) {
    if (!visible(node)) continue;
    checked++;
    if (!named(node)) findings.push({ rule: 'persistent_accessible_name', element: identify(node) });
    if (Number(node.getAttribute('tabindex')) > 0) findings.push({ rule: 'no_positive_tab_order', element: identify(node) });
    for (const attribute of ['aria-labelledby', 'aria-describedby', 'aria-controls']) {
      const refs = (node.getAttribute(attribute) || '').trim().split(/\s+/).filter(Boolean);
      if (refs.some(id => !doc.getElementById(id))) findings.push({ rule: 'existing_aria_reference', attribute, element: identify(node) });
    }
    if (node.id && [...doc.querySelectorAll('[id]')].filter(item => item.id === node.id).length > 1) findings.push({ rule: 'unique_control_id', element: identify(node) });
  }
  const active = doc.activeElement;
  if (active && active !== doc.body && !visible(active)) findings.push({ rule: 'focus_not_hidden_or_inert', element: identify(active) });
  return {
    status: findings.length ? 'FAIL' : 'PASS', checks: checked, findings,
    focus: { tag: active?.tagName?.toLowerCase() || null, in_materialized_content: Boolean(active?.closest('.dorsey-materialized')), on_recover_control: active?.matches('[data-dorsey-action=recover]') || false },
    limitation: 'bounded_live_DOM_checks_not_complete_accessibility_or_human_certification',
  };
}
