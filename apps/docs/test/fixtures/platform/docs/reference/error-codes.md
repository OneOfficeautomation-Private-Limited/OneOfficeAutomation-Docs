# Error codes

A small cut of the Platform's error list for the docs tests (test/fixtures/platform).

47 codes in 3 areas.

## A2A

| Code | What it means | What to do | Where |
|---|---|---|---|
| `A2A.BAD_ANSWER` | The agent card at … is not a JSON object<br>The A2A agent gave no answer<br>The A2A agent's answer to … is not a JSON-RPC answer | Check that the address is an A2A agent.<br>Check that the address is an A2A agent's JSON-RPC address.<br>Check that the address is an A2A agent (not a web page) and that it is running. | packages |
| `A2A.BOTH` | Give either the outside tool's name or the agent's address, not both | Clear one of the two fields. | packages |
| `A2A.DENIED` | The A2A agent refused the sign-in (HTTP …) | Check the token. | packages |
| `A2A.ERROR` | The A2A agent refused …: …message… | Check the message and the task id; the message has the agent's answer. | packages |
| `A2A.HTTP` | The A2A agent answered HTTP … | Check the agent's address and its token; the agent may also be down. | packages |
| `A2A.NOT_AGENT` | The outside tool … is an MCP server, not an A2A agent | Use the MCP tools for it, or name an A2A agent from Manage > Outside tools. | packages |
| `A2A.NO_AGENT` | Give the outside tool's name or the agent's address | Name an A2A agent from Manage > Outside tools, or give its address and token. | packages |
| `A2A.NO_JSONRPC` | The agent card names no JSON-RPC address | Give the agent's JSON-RPC address instead of its card's. | packages |
| `A2A.NO_TASK` | Give the task's id | Take it from Send message's task_id. | packages |
| `A2A.NO_TEXT` | Give the message to send | Fill in the message. | packages |
| `A2A.TASK_FAILED` | The agent's task …: …text… | Read the agent's answer in the message; change the request, or turn off Fail on failed to handle it in the agent. | packages |
| `A2A.TIMEOUT` | No answer from the A2A agent … in time | Try again later, or give it more time. | packages |
| `A2A.UNREACHABLE` | Cannot reach the A2A agent …: … | Check the address and that the agent is running. | packages |

## ACTION

| Code | What it means | What to do | Where |
|---|---|---|---|
| `ACTION.INPUT_INVALID` | Input '…' cannot be converted to …<br>Input '…' must be a whole number, got …<br>Input '…' is too large: … | Give a value of the type the input expects.<br>Round the value first (Number > Round), or check the calculation that produced it.<br>Give a smaller number. | runner |
| `ACTION.INPUT_MISSING` | Input '…' has no value…: what it refers to is empty or missing…… | … | runner |
| `ACTION.NOT_IN_THIS_PROGRAM` | …/… cannot run in this program: … | Run the automation with the full install (bin\ooa.bat run) or on a runner. | runner |
| `ACTION.OUTPUT_MISSING` | Action did not return output '…' | Update the toolkit; it did not return an output it declares. | runner |
| `ACTION.UNEXPECTED` | …/… raised …: …<br>Cannot call …/…: … | Run the step again; if it keeps happening, report it to the toolkit's publisher with the run id.<br>Update the toolkit; if it keeps happening, report it with the run log.<br>Report this to the toolkit publisher with the run id. | runner |

## AD

| Code | What it means | What to do | Where |
|---|---|---|---|
| `AD.ACCESS_DENIED` | Not allowed: … | The bind account needs permission for this change. | toolkits/microsoft |
| `AD.ALREADY_EXISTS` | An object with that name already exists: … | Pick another name or container. | toolkits/microsoft |
| `AD.AMBIGUOUS` | More than one user is named '…'<br>More than one … is named '…' | Give the logon name or the distinguished name instead.<br>Give the distinguished name instead. | toolkits/microsoft |
| `AD.AUTH_FAILED` | Directory sign-in failed: … | Check the bind user and password. | toolkits/microsoft |
| `AD.BAD_ATTRIBUTE` | Invalid attribute name '…' | Use the attribute's LDAP name, for example mail or telephoneNumber.<br>Example: description, telephoneNumber or managedBy. | toolkits/microsoft |
| `AD.BAD_DATE` | Invalid date '…' | Use yyyy-MM-dd, e.g. 2026-12-31, or never. | toolkits/microsoft |
| `AD.BAD_DN` | Not a distinguished name: '…'<br>No domain to build the distinguished name in<br>'…' is not a domain name | Example: OU=Staff,DC=corp,DC=example,DC=com.<br>Give domain, e.g. corp.example.com, or start the path with it.<br>Use the DNS name, e.g. corp.example.com. | toolkits/microsoft |
| `AD.BAD_EMAIL` | Not an email address: '…' | Example: jdoe@corp.example.com. | toolkits/microsoft |
| `AD.BAD_FILTER` | Invalid LDAP filter: … | Example: (&(objectClass=user)(sAMAccountName=jdoe)) | toolkits/microsoft |
| `AD.BAD_MODE` | Unknown mode '…' | Use replace, add or remove. | toolkits/microsoft |
| `AD.BAD_NAME` | No user given<br>The … name is empty<br>The … name is longer than 64 characters | Fill in the user's logon name, full name or distinguished name.<br>Fill in the name.<br>Shorten the name to 64 characters or fewer. | toolkits/microsoft |
| `AD.BAD_OPTION` | StartTLS is for ldap:// addresses; ldaps:// is already encrypted<br>A user who must change the password at first sign-in cannot also be stopped from changing it<br>name_kind is CN or OU, not '…' | Turn StartTLS off, or use ldap://.<br>Turn off one of the two options.<br>Set name_kind to CN or OU. | toolkits/microsoft |
| `AD.BAD_RETURN_AS` | Unknown result form '…' | Use table, names or dns. | toolkits/microsoft |
| `AD.BAD_SECURITY_DESCRIPTOR` | The user's security descriptor could not be read | Check that the server is Active Directory. | toolkits/microsoft |
| `AD.BAD_TARGET` | Unknown rename target '…' | Use object, sign_in or both. | toolkits/microsoft |
| `AD.BAD_TIMEOUT` | Timeouts must be 1-600 s (connect) and 1-3600 s (read) | Set the connect timeout between 1 and 600 seconds and the read timeout between 1 and 3600 seconds. | toolkits/microsoft |
| `AD.BAD_TYPE` | Unknown member type '…' | Use all, user, group or computer. | toolkits/microsoft |
| `AD.BAD_URL` | '…' is not an LDAP address<br>The address has no server name | Example: ldaps://dc01.corp.example.com:636 or LDAP://dc01/DC=corp,DC=com.<br>Example: ldaps://dc01.corp.example.com:636. | toolkits/microsoft |
| `AD.CERTIFICATE_NOT_TRUSTED` | The domain controller's certificate is not trusted: … | Add the company CA's certificate to the Windows certificate store (Trusted Root), or give it in ca_file. | toolkits/microsoft |
| `AD.ERROR` | … | Check the connection (server, port, user and password) and that the runner can reach the domain controller. | toolkits/microsoft |
| `AD.NOT_EMPTY` | The object still contains other objects: … | Move or delete what is inside first, or use the recursive option. | toolkits/microsoft |
| `AD.NO_BASE_DN` | Say where searches start (base_dn) | Example: DC=corp,DC=example,DC=com, or put it in the address: LDAP://dc01/DC=corp,DC=com. | toolkits/microsoft |
| `AD.NO_CHANGES` | No details to change | Fill at least one input. | toolkits/microsoft |
| `AD.NO_SECURITY_DESCRIPTOR` | The user was created but its permissions cannot be read to stop password changes<br>Cannot read the permissions of … | The bind account needs permission to read and change permissions; this option works on Active Directory only. | toolkits/microsoft |
| `AD.NO_VALUE` | Give the value to … | Fill in Value. | toolkits/microsoft |
| `AD.TLS_FAILED` | StartTLS failed: … | Check that the server offers StartTLS and that its certificate is trusted (ca_file). | toolkits/microsoft |
| `AD.UNREACHABLE` | Cannot reach the directory: … | Check the server name, port and network. | toolkits/microsoft |
| `AD.USER_NOT_FOUND` | User '…' not found | Check the logon name (sAMAccountName or UPN), full name or distinguished name. | toolkits/microsoft |
| `AD.USE_RESET_PASSWORD` | Use Reset password to change passwords | Use the Reset password step instead. | toolkits/microsoft |
