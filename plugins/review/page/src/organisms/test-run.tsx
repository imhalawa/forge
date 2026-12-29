import {
  Button, Dialog, DialogActions, DialogBody, DialogContent, DialogSurface, DialogTitle,
} from '@fluentui/react-components'
import { CheckmarkCircleRegular, DismissCircleRegular, WarningRegular } from '@fluentui/react-icons'

import { countsOf, type TestRun, whenOf } from '../domain/test-run'

type Props = { run: TestRun; onClose: () => void }

export const TestRunDialog = ({ run, onClose }: Props) => (
  <Dialog open onOpenChange={onClose}>
    <DialogSurface>
      <DialogBody>
        <DialogTitle>Last test run</DialogTitle>
        <DialogContent className="review-run">
          <p>
            {run.failures.length > 0
              ? <DismissCircleRegular className="review-failed" aria-hidden />
              : <CheckmarkCircleRegular className="review-passed" aria-hidden />}
            {countsOf(run)}, run {whenOf(run)}
          </p>
          {run.isOutdated && <p><WarningRegular aria-hidden />Older than the change</p>}
          <ul>
            {run.failures.map(({ name, message }) => (
              <li key={name}>
                <strong>{name}</strong>
                {message && <pre>{message}</pre>}
              </li>
            ))}
          </ul>
        </DialogContent>
        <DialogActions>
          <Button appearance="primary" onClick={onClose}>Close</Button>
        </DialogActions>
      </DialogBody>
    </DialogSurface>
  </Dialog>
)
