
import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { Helmet } from 'react-helmet';
import { Shield, AlertTriangle, CheckCircle, XCircle, RefreshCw, ArrowLeft } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardHeader, CardTitle, CardDescription, CardContent, CardFooter } from '@/components/ui/card';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Table, TableHeader, TableBody, TableHead, TableRow, TableCell } from '@/components/ui/table';
import { Badge } from '@/components/ui/badge';
import { supabase } from '@/lib/supabaseClient';
import { useToast } from '@/hooks/use-toast';

export default function EmailSecurityTestPage() {
  const { toast } = useToast();
  const [loading, setLoading] = useState(false);
  const [testResults, setTestResults] = useState([]);
  const [securityLogs, setSecurityLogs] = useState([]);
  const [currentUser, setCurrentUser] = useState(null);
  
  // Test form state
  const [testUserId, setTestUserId] = useState('');
  const [testNewEmail, setTestNewEmail] = useState('');

  useEffect(() => {
    fetchCurrentUser();
    fetchSecurityLogs();
  }, []);

  const fetchCurrentUser = async () => {
    const { data: { user } } = await supabase.auth.getUser();
    if (user) {
      const { data: profile } = await supabase
        .from('profiles')
        .select('*')
        .eq('id', user.id)
        .single();
      setCurrentUser(profile);
    }
  };

  const fetchSecurityLogs = async () => {
    const { data, error } = await supabase
      .from('security_violations')
      .select('*')
      .in('violation_type', ['unauthorized_email_change_attempt', 'admin_email_update'])
      .order('created_at', { ascending: false })
      .limit(20);

    if (!error && data) {
      setSecurityLogs(data);
    }
  };

  const addTestResult = (test, success, message) => {
    setTestResults(prev => [...prev, {
      id: Date.now(),
      test,
      success,
      message,
      timestamp: new Date().toISOString()
    }]);
  };

  const testDirectEmailUpdate = async () => {
    setLoading(true);
    try {
      // Attempt to update email directly via Supabase client (should FAIL)
      const { error } = await supabase
        .from('profiles')
        .update({ email: 'hacker@example.com' })
        .eq('id', currentUser.id);

      if (error) {
        addTestResult(
          'Direct Email Update (Regular User)',
          true,
          `✅ BLOCKED: ${error.message} - Email protection is working!`
        );
        toast({
          title: "Security Test Passed",
          description: "Direct email modification was blocked by RLS policy",
          variant: "default"
        });
      } else {
        addTestResult(
          'Direct Email Update (Regular User)',
          false,
          '❌ FAILED: Email was updated - SECURITY VULNERABILITY!'
        );
        toast({
          title: "Security Vulnerability Detected",
          description: "Email was modified without proper authorization",
          variant: "destructive"
        });
      }
    } catch (err) {
      addTestResult(
        'Direct Email Update (Regular User)',
        true,
        `✅ BLOCKED: ${err.message}`
      );
    } finally {
      setLoading(false);
      fetchSecurityLogs();
    }
  };

  const testAdminEmailUpdate = async () => {
    if (!testUserId || !testNewEmail) {
      toast({
        title: "Missing Information",
        description: "Please provide both User ID and New Email",
        variant: "destructive"
      });
      return;
    }

    const uuidRe = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
    const emailRe = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;
    if (!uuidRe.test(testUserId.trim())) {
      toast({ title: "Geçersiz User ID", description: "Geçerli bir UUID girin", variant: "destructive" });
      return;
    }
    if (!emailRe.test(testNewEmail.trim())) {
      toast({ title: "Geçersiz e-posta", description: "Geçerli bir e-posta girin", variant: "destructive" });
      return;
    }
    if (!window.confirm(`${testUserId} kullanıcısının e-postası KALICI olarak ${testNewEmail} yapılacak. Onaylıyor musunuz?`)) {
      return;
    }

    setLoading(true);
    try {
      const { data: { session } } = await supabase.auth.getSession();
      
      const response = await supabase.functions.invoke('update-user-email', {
        body: JSON.stringify({
          user_id: testUserId,
          new_email: testNewEmail
        }),
        headers: {
          Authorization: `Bearer ${session?.access_token}`
        }
      });

      if (response.error) {
        addTestResult(
          'Admin Email Update via Edge Function',
          false,
          `❌ FAILED: ${response.error.message}`
        );
        toast({
          title: "Update Failed",
          description: response.error.message,
          variant: "destructive"
        });
      } else if (response.data?.success) {
        addTestResult(
          'Admin Email Update via Edge Function',
          true,
          `✅ SUCCESS: Email updated to ${testNewEmail}`
        );
        toast({
          title: "Email Updated",
          description: `Successfully updated email to ${testNewEmail}`,
          variant: "default"
        });
      } else {
        addTestResult(
          'Admin Email Update via Edge Function',
          false,
          `❌ FAILED: ${response.data?.error || 'Unknown error'}`
        );
      }
    } catch (err) {
      addTestResult(
        'Admin Email Update via Edge Function',
        false,
        `❌ ERROR: ${err.message}`
      );
    } finally {
      setLoading(false);
      fetchSecurityLogs();
      setTestUserId('');
      setTestNewEmail('');
    }
  };

  const testOtherProfileUpdate = async () => {
    setLoading(true);
    const originalName = currentUser?.name ?? null;
    try {
      // Attempt to update other profile fields (should SUCCEED)
      const { error } = await supabase
        .from('profiles')
        .update({ name: 'Test Name Update' })
        .eq('id', currentUser.id);

      if (error) {
        addTestResult(
          'Update Other Profile Fields',
          false,
          `❌ FAILED: ${error.message}`
        );
      } else {
        // RLS izin verdi — testi kanıtladıktan sonra orijinal adı geri yükle (yıkıcı olmasın).
        await supabase.from('profiles').update({ name: originalName }).eq('id', currentUser.id);
        addTestResult(
          'Update Other Profile Fields',
          true,
          '✅ SUCCESS: Non-email fields updatable (name restored)'
        );
        toast({
          title: "Profile Update Success",
          description: "Non-email fields updated successfully (name restored)",
          variant: "default"
        });
      }
    } catch (err) {
      addTestResult(
        'Update Other Profile Fields',
        false,
        `❌ ERROR: ${err.message}`
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <>
      <Helmet>
        <title>Email Security Test - Admin Panel</title>
        <meta name="description" content="Test email modification security policies" />
      </Helmet>

      <div className="min-h-screen bg-slate-950 py-8 px-4">
        <div className="max-w-7xl mx-auto space-y-6">
          {/* Header */}
          <div className="flex items-center gap-3">
            <Link to="/admin" className="text-slate-400 hover:text-white transition-colors">
              <ArrowLeft className="h-5 w-5" />
            </Link>
            <div>
              <h1 className="text-xl font-bold text-white flex items-center gap-2">
                <Shield className="h-5 w-5 text-emerald-400" /> Email Güvenlik Testi
              </h1>
              <p className="text-xs text-slate-500">E-posta değiştirme güvenlik politikalarını doğrula.</p>
            </div>
          </div>

          {/* Current User Info */}
          {currentUser && (
            <Card className="bg-slate-800/50 border-slate-700">
              <CardHeader>
                <CardTitle className="text-white">Current User</CardTitle>
              </CardHeader>
              <CardContent className="space-y-2 text-slate-300">
                <p><strong>ID:</strong> {currentUser.id}</p>
                <p><strong>Name:</strong> {currentUser.name}</p>
                <p><strong>Email:</strong> {currentUser.email}</p>
                <p><strong>Tickets:</strong> {currentUser.tickets}</p>
              </CardContent>
            </Card>
          )}

          {/* Security Tests */}
          <div className="grid md:grid-cols-2 gap-6">
            {/* Test 1: Direct Email Update */}
            <Card className="bg-slate-800/50 border-slate-700">
              <CardHeader>
                <CardTitle className="text-white flex items-center gap-2">
                  <AlertTriangle className="h-5 w-5 text-yellow-400" />
                  Test 1: Direct Email Update
                </CardTitle>
                <CardDescription className="text-slate-400">
                  Attempt to update email via direct Supabase query (should FAIL)
                </CardDescription>
              </CardHeader>
              <CardContent>
                <Alert className="bg-yellow-900/20 border-yellow-900/50 mb-4">
                  <AlertDescription className="text-yellow-200">
                    This test attempts to change your email to "hacker@example.com".
                    The RLS policy should block this operation.
                  </AlertDescription>
                </Alert>
              </CardContent>
              <CardFooter>
                <Button
                  onClick={testDirectEmailUpdate}
                  disabled={loading}
                  variant="outline"
                  className="w-full"
                >
                  {loading ? 'Testing...' : 'Run Test'}
                </Button>
              </CardFooter>
            </Card>

            {/* Test 2: Other Profile Fields */}
            <Card className="bg-slate-800/50 border-slate-700">
              <CardHeader>
                <CardTitle className="text-white flex items-center gap-2">
                  <CheckCircle className="h-5 w-5 text-emerald-400" />
                  Test 2: Other Profile Updates
                </CardTitle>
                <CardDescription className="text-slate-400">
                  Update non-email fields (should SUCCEED)
                </CardDescription>
              </CardHeader>
              <CardContent>
                <Alert className="bg-emerald-900/20 border-emerald-900/50 mb-4">
                  <AlertDescription className="text-emerald-200">
                    This test updates your name to verify that non-email fields
                    can still be modified normally.
                  </AlertDescription>
                </Alert>
              </CardContent>
              <CardFooter>
                <Button
                  onClick={testOtherProfileUpdate}
                  disabled={loading}
                  variant="outline"
                  className="w-full"
                >
                  {loading ? 'Testing...' : 'Run Test'}
                </Button>
              </CardFooter>
            </Card>
          </div>

          {/* Test 3: Admin Email Update */}
          <Card className="bg-slate-800/50 border-slate-700">
            <CardHeader>
              <CardTitle className="text-white flex items-center gap-2">
                <Shield className="h-5 w-5 text-blue-400" />
                Test 3: Admin Email Update (Edge Function)
              </CardTitle>
              <CardDescription className="text-slate-400">
                Update email via admin-authorized Edge Function (should SUCCEED for admins)
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div>
                <Label htmlFor="userId" className="text-slate-300">User ID</Label>
                <Input
                  id="userId"
                  value={testUserId}
                  onChange={(e) => setTestUserId(e.target.value)}
                  placeholder="Enter user ID to update"
                  className="bg-slate-900 border-slate-700 text-white"
                />
              </div>
              <div>
                <Label htmlFor="newEmail" className="text-slate-300">New Email</Label>
                <Input
                  id="newEmail"
                  type="email"
                  value={testNewEmail}
                  onChange={(e) => setTestNewEmail(e.target.value)}
                  placeholder="newemail@example.com"
                  className="bg-slate-900 border-slate-700 text-white"
                />
              </div>
            </CardContent>
            <CardFooter>
              <Button
                onClick={testAdminEmailUpdate}
                disabled={loading}
                className="w-full"
              >
                {loading ? 'Updating...' : 'Update Email (Admin Only)'}
              </Button>
            </CardFooter>
          </Card>

          {/* Test Results */}
          {testResults.length > 0 && (
            <Card className="bg-slate-800/50 border-slate-700">
              <CardHeader>
                <CardTitle className="text-white flex items-center justify-between">
                  Test Results
                  <Button
                    onClick={() => setTestResults([])}
                    variant="outline"
                    size="sm"
                  >
                    Clear Results
                  </Button>
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="space-y-3">
                  {testResults.map((result) => (
                    <div
                      key={result.id}
                      className={`p-4 rounded-lg border ${
                        result.success
                          ? 'bg-emerald-900/20 border-emerald-900/50'
                          : 'bg-red-900/20 border-red-900/50'
                      }`}
                    >
                      <div className="flex items-start gap-3">
                        {result.success ? (
                          <CheckCircle className="h-5 w-5 text-emerald-400 mt-0.5 flex-shrink-0" />
                        ) : (
                          <XCircle className="h-5 w-5 text-red-400 mt-0.5 flex-shrink-0" />
                        )}
                        <div className="flex-grow">
                          <h4 className="font-semibold text-white mb-1">{result.test}</h4>
                          <p className={`text-sm ${result.success ? 'text-emerald-200' : 'text-red-200'}`}>
                            {result.message}
                          </p>
                          <p className="text-xs text-slate-400 mt-1">
                            {new Date(result.timestamp).toLocaleString()}
                          </p>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>
          )}

          {/* Security Logs */}
          <Card className="bg-slate-800/50 border-slate-700">
            <CardHeader>
              <CardTitle className="text-white flex items-center justify-between">
                Security Violation Logs
                <Button
                  onClick={fetchSecurityLogs}
                  variant="outline"
                  size="sm"
                >
                  <RefreshCw className="h-4 w-4 mr-2" />
                  Refresh
                </Button>
              </CardTitle>
              <CardDescription className="text-slate-400">
                All email modification attempts are logged here
              </CardDescription>
            </CardHeader>
            <CardContent>
              <div className="overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow className="border-slate-700">
                      <TableHead className="text-slate-300">Type</TableHead>
                      <TableHead className="text-slate-300">User ID</TableHead>
                      <TableHead className="text-slate-300">Details</TableHead>
                      <TableHead className="text-slate-300">IP Address</TableHead>
                      <TableHead className="text-slate-300">Timestamp</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {securityLogs.length === 0 ? (
                      <TableRow>
                        <TableCell colSpan={5} className="text-center text-slate-400 py-8">
                          No security logs found. Run tests to generate logs.
                        </TableCell>
                      </TableRow>
                    ) : (
                      securityLogs.map((log) => (
                        <TableRow key={log.id} className="border-slate-700">
                          <TableCell>
                            <Badge
                              variant={log.violation_type === 'admin_email_update' ? 'default' : 'destructive'}
                            >
                              {log.violation_type}
                            </Badge>
                          </TableCell>
                          <TableCell className="text-slate-300 font-mono text-xs">
                            {log.user_id?.substring(0, 8)}...
                          </TableCell>
                          <TableCell className="text-slate-300 text-sm max-w-md">
                            {log.details?.old_email && (
                              <div>Old: {log.details.old_email}</div>
                            )}
                            {log.details?.new_email && (
                              <div>New: {log.details.new_email}</div>
                            )}
                            {log.details?.attempted_new_email && (
                              <div>Attempted: {log.details.attempted_new_email}</div>
                            )}
                          </TableCell>
                          <TableCell className="text-slate-300 text-sm">
                            {log.ip_address || 'N/A'}
                          </TableCell>
                          <TableCell className="text-slate-300 text-sm">
                            {new Date(log.created_at).toLocaleString()}
                          </TableCell>
                        </TableRow>
                      ))
                    )}
                  </TableBody>
                </Table>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    </>
  );
}
