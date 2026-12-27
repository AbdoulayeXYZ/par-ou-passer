// A trip as a strip of track: the visitor reads it from top to bottom, as they would ride it.

import type { Copy } from '../lib/copy.ts';
import { labelOf } from '../lib/network.ts';
import type { Plan, Step } from '../lib/planner.ts';

function StepLine({ step, copy }: { step: Step; copy: Copy }) {
  if (step.type === 'walk') {
    return (
      <li className="step step-walk">
        <strong>{copy.walk(step.to)}</strong>
        <span>{`${copy.about(step.minutes)}, ${copy.metres(step.metres)}`}</span>
      </li>
    );
  }
  if (step.type === 'connect') {
    return (
      <li className="step step-connect">
        <strong>{copy.connect(step.to)}</strong>
        <span>{`${copy.kilometres(step.kilometres)}. ${copy.connectNote}`}</span>
      </li>
    );
  }
  return (
    <li className={`step step-ride step-${step.line.toLowerCase()}`}>
      <strong>{copy.ride(step.from, step.line, step.direction)}</strong>
      <span>{[copy.stops(step.stops), copy.about(step.minutes), copy.wait(step.waitMinutes), ...(step.fare ? [copy.fare(step.fare)] : [])].join(', ')}</span>
      <strong className="off">{copy.getOff(step.to)}</strong>
    </li>
  );
}

export interface TripStepsProps {
  plan: Plan;
  copy: Copy;
  onPick: (which: 'from' | 'to', name: string) => void;
}

export function TripSteps({ plan, copy, onPick }: TripStepsProps) {
  if (plan.status === 'unclear') {
    return (
      <div className="unclear" role="status">
        <p>{plan.reason === 'ambiguous' ? copy.which(plan.query) : copy.unknown(plan.query)}</p>
        {plan.candidates.length > 0 && (
          <ul>
            {plan.candidates.map((found) => (
              <li key={`${labelOf(found)}${found.lat}`}>
                <button type="button" onClick={() => onPick(plan.which, labelOf(found))}>{labelOf(found)}</button>
              </li>
            ))}
          </ul>
        )}
      </div>
    );
  }
  if (plan.status !== 'ok') {
    return (
      <p className="unclear" role="status">
        {plan.status === 'same' ? copy.same : `${copy.walkOnly(plan.to.name)} ${copy.metres(plan.metres)}, ${copy.about(plan.minutes)}.`}
      </p>
    );
  }
  return (
    <div role="status">
      <p className="total">
        <strong>{copy.about(plan.trip.minutes)}</strong>
        {plan.trip.partial && <span>{copy.partial}</span>}
      </p>
      <ol className="steps">
        {plan.trip.steps.map((step) => <StepLine key={`${step.type}${step.from}${step.to}`} step={step} copy={copy} />)}
      </ol>
    </div>
  );
}
