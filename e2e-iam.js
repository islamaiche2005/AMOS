const axios = require('axios');

const API_URL = 'http://localhost:4000/api/v1';

async function runE2E() {
  console.log('--- Starting IAM & Team Management E2E Test ---');
  try {
    // 1. Login as Admin
    console.log('1. Logging in as Admin...');
    const loginRes = await axios.post(`${API_URL}/auth/login`, {
      email: 'admin@amos.dz',
      password: 'ChangeMe123!',
    });
    const cookies = loginRes.headers['set-cookie'] || [];
    const csrfRes = await axios.get(`${API_URL}/auth/csrf`);
    const csrfToken = csrfRes.data.data ? csrfRes.data.data.csrfToken : csrfRes.data.csrfToken;
    const adminUser = loginRes.data.data ? loginRes.data.data.user : loginRes.data.user;
    const tenantId = loginRes.data.data ? loginRes.data.data.tenant.id : loginRes.data.tenant.id;
    if (!tenantId) {
      throw new Error('Admin has no active tenant!');
    }
    console.log(`Using Tenant ID: ${tenantId}`);

    const headers = {
      Cookie: cookies.join('; '),
      'x-csrf-token': csrfToken,
      'x-tenant-id': tenantId,
    };

    console.log('3. Fetching active team members...');
    const membersRes = await axios.get(`${API_URL}/iam/teams/members`, { headers });
    let members = membersRes.data;
    if (members.data) members = members.data;
    if (members.data) members = members.data; // Handle double-wrapped data
    
    console.log(`Found ${members?.length} members.`);
    if (!Array.isArray(members)) {
      console.log('membersRes.data:', membersRes.data);
    }
    
    // Find the admin's membership
    const adminMembership = members.find((m) => m.userId === adminUser.id);
    if (!adminMembership) {
      throw new Error('Admin is not a member of this tenant!');
    }
    // Attempt to remove self (should fail)
    console.log('4. Attempting to remove self (should fail)...');
    try {
      await axios.delete(`${API_URL}/iam/teams/members/${adminMembership.id}`, { headers });
      throw new Error('Should have failed to remove self!');
    } catch (err) {
      if (err.response?.status === 400 && err.response?.data?.message.includes('remove yourself')) {
        console.log('Success: Prevented self-removal.');
      } else {
        throw err;
      }
    }

    // 5. Fetch Roles to get a valid roleId
    console.log('5. Fetching roles for invitation...');
    const rolesRes = await axios.get(`${API_URL}/iam/roles`, { headers });
    const roles = rolesRes.data.data;
    const agentRole = roles.find((r) => r.name === 'AGENT');
    if (!agentRole) {
      throw new Error('AGENT role not found!');
    }

    // 6. Create an Invitation
    const inviteEmail = `test-invite-${Date.now()}@example.com`;
    console.log(`6. Creating invitation for ${inviteEmail}...`);
    const inviteRes = await axios.post(`${API_URL}/iam/invitations`, {
      email: inviteEmail,
      roleId: agentRole.id,
    }, { headers });
    const invitation = inviteRes.data.data;
    console.log(`Created invitation with ID: ${invitation.id}`);

    // 7. Fetch Invitations
    console.log('7. Fetching pending invitations...');
    const fetchInvitesRes = await axios.get(`${API_URL}/iam/invitations`, { headers });
    const invitations = fetchInvitesRes.data.data;
    const foundInvite = invitations.find((i) => i.id === invitation.id);
    if (!foundInvite) {
      throw new Error('Newly created invitation not found in list!');
    }
    console.log('Success: Invitation found in list.');

    // 8. Revoke Invitation
    console.log(`8. Revoking invitation ${invitation.id}...`);
    await axios.patch(`${API_URL}/iam/invitations/${invitation.id}/revoke`, {}, { headers });
    
    // Verify revocation
    const verifyInvitesRes = await axios.get(`${API_URL}/iam/invitations`, { headers });
    const revokedInvite = verifyInvitesRes.data.data.find((i) => i.id === invitation.id);
    if (revokedInvite.status !== 'REVOKED') {
      throw new Error('Invitation status is not REVOKED!');
    }
    console.log('Success: Invitation revoked successfully.');

    console.log('✅ E2E Test Completed Successfully!');
  } catch (err) {
    console.log('--- ERROR START ---');
    console.log(err);
    if (err.response) {
      console.log(err.response.data);
    }
    console.log('--- ERROR END ---');
    process.exit(1);
  }
}

runE2E();
