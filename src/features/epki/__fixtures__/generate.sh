#!/usr/bin/env bash
set -euo pipefail

cd "$(dirname "$0")"
work="$(mktemp -d)"
trap 'rm -rf "$work"' EXIT
password="test1234!"
native="$work"
if command -v cygpath >/dev/null 2>&1; then
  native="$(cygpath -m "$work")"
fi

cat > "$work/extensions.cnf" <<CONF
[v3_ca]
basicConstraints = critical, CA:TRUE, pathlen:0
keyUsage = critical, keyCertSign, cRLSign
certificatePolicies = 1.2.410.100001.5.3.1.3, 1.2.410.100001.5.3.1.7

[v3_personal]
basicConstraints = CA:FALSE
keyUsage = critical, digitalSignature, nonRepudiation
certificatePolicies = 1.2.410.100001.5.3.1.3
crlDistributionPoints = crl_dp

[crl_dp]
fullname = @crl_names

[crl_names]
URI = ldap://ldap.epki.go.kr:389/cn=crl1p1dp1,ou=crldp,ou=GPKI,o=Government of Korea,c=KR?certificateRevocationList;binary

[v3_server]
basicConstraints = CA:FALSE
keyUsage = critical, digitalSignature, keyEncipherment
certificatePolicies = 1.2.410.100001.5.3.1.7

[ca]
default_ca = fixture_ca

[fixture_ca]
database = $native/index.txt
crlnumber = $native/crlnumber
default_md = sha256
default_crl_days = 3650
CONF

write_ca_dn() {
  cat > "$work/dn.cnf" <<CONF
[req]
distinguished_name = dn
prompt = no
utf8 = yes
string_mask = utf8only

[dn]
C = KR
O = Government of Korea
OU = GPKI
CN = $1
CONF
}

write_person_dn() {
  cat > "$work/dn.cnf" <<CONF
[req]
distinguished_name = dn
prompt = no
utf8 = yes
string_mask = utf8only

[dn]
C = KR
O = Government of Korea
0.OU = 경기도교육청
1.OU = people
CN = $1
CONF
}

new_key() {
  openssl genpkey -algorithm RSA -pkeyopt rsa_keygen_bits:2048 -out "$1" 2>/dev/null
}

self_signed() {
  write_ca_dn "$2"
  openssl req -new -x509 -config "$work/dn.cnf" -key "$1" -days 7300 \
    -addext "basicConstraints=critical,CA:TRUE" \
    -addext "keyUsage=critical,keyCertSign,cRLSign" -out "$3"
}

issue() {
  local key="$1" ca_cert="$2" ca_key="$3" ext="$4" out="$5"
  openssl req -new -config "$work/dn.cnf" -key "$key" -out "$work/request.csr"
  openssl x509 -req -in "$work/request.csr" -CA "$ca_cert" -CAkey "$ca_key" \
    -CAserial "$work/serial.srl" -CAcreateserial -days 3650 -sha256 \
    -extfile "$work/extensions.cnf" -extensions "$ext" -out "$out" 2>/dev/null
}

for name in root ca other-root other-ca personal revoked server outsider; do
  new_key "$work/$name.key"
done

self_signed "$work/root.key" "Fixture Root CA" root.pem
write_ca_dn "Fixture CA"
issue "$work/ca.key" root.pem "$work/root.key" v3_ca ca.pem
self_signed "$work/other-root.key" "Other Root CA" "$work/other-root.pem"
write_ca_dn "Other CA"
issue "$work/other-ca.key" "$work/other-root.pem" "$work/other-root.key" \
  v3_ca "$work/other-ca.pem"

write_person_dn "123홍길동001"
issue "$work/personal.key" ca.pem "$work/ca.key" v3_personal "$work/personal.pem"
write_person_dn "123김폐지002"
issue "$work/revoked.key" ca.pem "$work/ca.key" v3_personal "$work/revoked.pem"
write_person_dn "SVR7530174001"
issue "$work/server.key" ca.pem "$work/ca.key" v3_server "$work/server.pem"
write_person_dn "123외부인003"
issue "$work/outsider.key" "$work/other-ca.pem" "$work/other-ca.key" \
  v3_personal "$work/outsider.pem"

for name in personal revoked server outsider; do
  openssl x509 -in "$work/$name.pem" -outform DER -out "$name.cert.der"
  openssl pkcs8 -topk8 -nocrypt -in "$work/$name.key" -outform DER \
    -out "$name.key.pk8"
done

openssl pkcs8 -topk8 -provider legacy -provider default -v2 seed-cbc \
  -iter 2048 -in "$work/personal.key" -outform DER \
  -passout "pass:$password" -out personal.pbes2.key

: > "$work/index.txt"
echo 01 > "$work/crlnumber"
openssl ca -config "$work/extensions.cnf" -cert ca.pem -keyfile "$work/ca.key" \
  -revoke "$work/revoked.pem"
openssl ca -config "$work/extensions.cnf" -cert ca.pem -keyfile "$work/ca.key" \
  -gencrl -out "$work/ca.crl.pem"
openssl crl -in "$work/ca.crl.pem" -outform DER -out ca.crl
