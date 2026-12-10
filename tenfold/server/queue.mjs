export const styles = ['letter', 'note', 'research', 'postscript', 'scribble', 'digital', 'handletter'];
export const designs = ['plain', 'grid', 'frame', 'coffee', 'together'];
export const fontSizes = [18, 22, 26, 30];
export class QueueError extends Error { constructor(message, status = 400) { super(message); this.status = status; } }
const required = (v, max, name) => {
  if (typeof v !== 'string' || !v.trim() || v.length > max) throw new QueueError(`Invalid ${name}`);
  return v;
};
export function transition(previous, action, input, now = Date.now()) {
  const state = structuredClone(previous || {jobs: []});
  for (const job of state.jobs) {
    job.fontSize ??= 22;
    job.design ??= 'plain';
    job.paperDate ??= '';
    if (job.state === 'claimed' && job.leaseUntil < now) { job.state = 'queued'; delete job.claim; }
    // Never retry a job that may already have produced paper.
    if (job.state === 'sending' && job.leaseUntil < now) job.state = 'uncertain';
  }
  let result;
  if (action === 'prepare') {
    const id = required(input.id, 100, 'id');
    if (!/^[a-zA-Z0-9_-]+$/.test(id)) throw new QueueError('Invalid id');
    const body = required(input.body, 1500, 'body');
    const title = required(input.title, 60, 'title');
    const signature = input.signature;
    if (typeof signature !== 'string' || signature.length > 60) throw new QueueError('Invalid signature');
    if (!styles.includes(input.style)) throw new QueueError('Unknown style');
    const fontSize = input.fontSize === undefined ? 22 : input.fontSize;
    if (!fontSizes.includes(fontSize)) throw new QueueError('Invalid font size');
    const design = input.design === undefined ? 'plain' : input.design;
    if (!designs.includes(design)) throw new QueueError('Unknown paper design');
    const paperDate = input.paperDate === undefined ? '' : input.paperDate;
    if (typeof paperDate !== 'string' || (paperDate !== '' && (!/^\d{4}-\d{2}-\d{2}$/.test(paperDate) || !Number.isFinite(Date.parse(paperDate)) || new Date(paperDate).toISOString().slice(0,10) !== paperDate))) throw new QueueError('Invalid paper date');
    const letter = {id, title, body, signature, style: input.style, fontSize, design, paperDate};
    const existing = state.jobs.find(j => j.id === id);
    if (existing) {
      if (Object.keys(letter).some(k => existing[k] !== letter[k])) throw new QueueError('ID already used for another letter', 409);
      result = existing;
    } else {
      if (state.jobs.length >= 200) throw new QueueError('Archive full; export and maintain it before adding letters', 409);
      result = {...letter, state:'draft', createdAt:now, updatedAt:now};
      state.jobs.push(result);
    }
  } else if (action === 'list') {
    result = state.jobs.map(({claim, leaseUntil, ...j}) => j).reverse();
  } else if (action === 'claim') {
    // Exactly one receiver may own a print session at a time.
    const occupied = state.jobs.some(j => ['claimed','sending','uncertain'].includes(j.state));
    const job = occupied ? null : state.jobs.find(j => j.state === 'queued');
    if (job) Object.assign(job, {state:'claimed', claim:required(input.claim,100,'claim'), leaseUntil:now+60000, updatedAt:now});
    result = job || null;
  } else {
    const job = state.jobs.find(j => j.id === input.id);
    if (!job) throw new QueueError('Letter not found', 404);
    if (action === 'print') {
      if (job.state === 'draft') Object.assign(job, {state:'queued', updatedAt:now});
      // Repeating the same print command cannot print another copy.
      result = {id:job.id, state:job.state};
    } else if (action === 'cancel') {
      if (!['draft','queued','cancelled'].includes(job.state)) throw new QueueError('Already claimed; stop on the receiver',409);
      Object.assign(job,{state:'cancelled', updatedAt:now}); result = {id:job.id,state:job.state};
    } else if (action === 'resolve') {
      if (job.state !== 'uncertain' || !['sent','cancelled'].includes(input.result)) throw new QueueError('Only uncertain jobs can be resolved as sent or cancelled',409);
      Object.assign(job,{state:input.result, updatedAt:now}); delete job.claim;
      result = {id:job.id,state:job.state};
    } else {
      if (!input.claim || input.claim !== job.claim) throw new QueueError('Claim does not match',409);
      if (action === 'begin') {
        if (!['claimed','sending'].includes(job.state)) throw new QueueError('Job cannot begin',409);
        Object.assign(job,{state:'sending',leaseUntil:now+600000,updatedAt:now});
      } else if (action === 'reject') {
        // The receiver could not render this letter; no Bluetooth send has begun.
        // Keep the letter in the archive without blocking every later delivery.
        if (job.state !== 'claimed') throw new QueueError('Only an unstarted job can be rejected',409);
        Object.assign(job,{state:'failed',error:required(input.error,200,'error'),updatedAt:now});
        delete job.claim;delete job.leaseUntil;
      } else if (action === 'finish') {
        if (!['sending','uncertain','sent'].includes(job.state)) throw new QueueError('Job has not begun',409);
        if (!['sent','uncertain'].includes(input.result)) throw new QueueError('Invalid outcome');
        if(job.state !== 'sent') Object.assign(job,{state:input.result,updatedAt:now});
      } else throw new QueueError('Unknown action',404);
      result = {id:job.id,state:job.state};
    }
  }
  return {state,result};
}
