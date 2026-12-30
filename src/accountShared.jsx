export const money = value => '₹' + Number(value || 0).toLocaleString('en-IN');

export const addressFields = [
  ['name','Full name'], ['email','Email address','email'], ['phone','Phone number','tel'],
  ['pin','PIN code'], ['address','Street address'], ['city','City'], ['state','State'],
];

export function AddressFields({ address = {}, prefix = '' }) {
  return <div className="field-grid">{addressFields.map(([name,label,type]) =>
    <label key={name}>{label}<input className="form-control" name={prefix+name} type={type} required defaultValue={address[name] || ''}
      pattern={name === 'pin' ? '[0-9]{6}' : name === 'phone' ? '[+]?[0-9 ]{8,16}' : undefined}/></label>)}</div>;
}
