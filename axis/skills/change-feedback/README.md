# Change Feedback

Sigrid's verdict on local changes before you commit or push.

```
/axis:change-feedback [maintainability|architecture|open-source|security]
```

It runs Sigrid CI locally on the working tree. Nothing is published to Sigrid. With no argument
it checks all four models.

For architecture it reports findings your change introduces or resolves. `/axis:architecture-drift`
checks more: every new dependency in your diff, including ones Sigrid doesn't flag.

## Prerequisites

- Customer and system in `.sigrid/profile.md` (`/axis:setup`), or stated in the prompt
- `SIGRID_CI_TOKEN` or `SIGRID_TOKEN` environment variable
- Python 3.9+
- Network access to `github.com` to clone the sigridci scripts, or a local clone named in your
  prompt
- Network access to `sigrid-says.com`
