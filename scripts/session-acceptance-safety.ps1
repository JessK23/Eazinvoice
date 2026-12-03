function ConvertTo-VerifiedOwnedContainer([string]$InspectJson, [string]$ExpectedId, [string]$ExpectedName, [string]$ExpectedOwner) {
  if ([string]::IsNullOrWhiteSpace($InspectJson)) { throw 'Docker inspection returned no data.' }
  try { $item = ($InspectJson | ConvertFrom-Json)[0] } catch { throw 'Docker inspection returned invalid JSON.' }
  $actualName = ([string]$item.Name).TrimStart('/')
  $actualOwner = [string]$item.Config.Labels.'eazinvoice.phase1.owner'
  if ([string]$item.Id -ne $ExpectedId -or $actualName -ne $ExpectedName -or $actualOwner -ne $ExpectedOwner) {
    throw 'Disposable container ownership verification failed.'
  }
  return $item
}
