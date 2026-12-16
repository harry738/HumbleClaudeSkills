# Security policy

## Supported versions

{{PROJECT}} is {{pre-1.0 | stable}}. Security fixes go to {{the latest release and the default branch | the versions in the table below}}.

| Version | Supported |
|---|---|
| {{latest}} | Yes |
| older | No |

## Reporting a vulnerability

Please report security issues privately, not in a public issue.

- Use the **Report a vulnerability** button on the repository's **Security** tab (private vulnerability reporting). {{Or email: security address, if you have one.}}
- Include the version or commit, steps to reproduce, and the impact you see. Use synthetic test data; never send real personal or confidential data.

You should get an acknowledgement within {{7}} days. Once a fix is released, an advisory is published, with credit to you if you want it.

## Scope

In scope:

- {{Bugs that let crafted input crash the software, exhaust resources, read or write files outside the intended location}}
- {{Bypasses of authentication, authorisation, input validation or other security checks}}
- {{Network requests or data sharing the user did not opt into}}

Out of scope:

- {{Deployments that ignore the documented security guidance, for example exposing a local-only tool to the internet}}
- Vulnerabilities in third-party components; report them upstream, though we want to hear if {{PROJECT}} makes them reachable.
- {{Accuracy issues that are not security issues; open a normal issue}}
