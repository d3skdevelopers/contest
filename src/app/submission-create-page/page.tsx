'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { useSession } from 'next-auth/react';
import CodeEditor from '@/components/editor/code-editor';
import LanguageSelector from '@/components/editor/language-selector';
import FileUpload from '@/components/editor/file-upload';
import SubmissionPreview from '@/components/editor/submission-preview';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Loader2, AlertCircle, CheckCircle } from 'lucide-react';

interface Challenge {
  id: string;
  title: string;
  description: string;
  languages: string[];
  testCases?: any;
  timeLimit: number;
  memoryLimit: number;
}

export default function SubmissionCreatePage({
  params,
}: {
  params: { challengeId: string };
}) {
  const router = useRouter();
  const { data: session, status } = useSession();
  const [challenge, setChallenge] = useState<Challenge | null>(null);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);
  
  // Form state
  const [code, setCode] = useState('');
  const [language, setLanguage] = useState('javascript');
  const [files, setFiles] = useState<Array<{ name: string; content: string }>>([]);
  const [submissionResult, setSubmissionResult] = useState<any>(null);
  
  useEffect(() => {
    if (status === 'unauthenticated') {
      router.push(`/auth/signin?redirect=/submission-create-page/${params.challengeId}`);
      return;
    }
    
    fetchChallengeData();
  }, [params.challengeId, status, router]);
  
  const fetchChallengeData = async () => {
    try {
      setLoading(true);
      const response = await fetch(`/api/challenge-single/${params.challengeId}`);
      const data = await response.json();
      
      if (data.success) {
        setChallenge(data.data.challenge);
        
        // Set default code from solution template if available
        if (data.data.challenge.solutionTemplate) {
          setCode(data.data.challenge.solutionTemplate);
        } else {
          // Set default code based on language
          const defaultCode = getDefaultCode(data.data.challenge.languages[0]);
          setCode(defaultCode);
          setLanguage(data.data.challenge.languages[0]);
        }
      } else {
        setError(data.error || 'Failed to load challenge');
      }
    } catch (err) {
      setError('Failed to load challenge data');
      console.error(err);
    } finally {
      setLoading(false);
    }
  };
  
  const getDefaultCode = (lang: string) => {
    const defaults: Record<string, string> = {
      javascript: `// Write your solution here\nfunction solve(input) {\n  // Your code here\n  return input;\n}\n\nmodule.exports = { solve };`,
      typescript: `// Write your solution here\ntype Input = any;\ntype Output = any;\n\nexport function solve(input: Input): Output {\n  // Your code here\n  return input;\n}`,
      python: `# Write your solution here\ndef solve(input):\n    # Your code here\n    return input`,
      go: `package main\n\n// Write your solution here\nfunc Solve(input interface{}) interface{} {\n\t// Your code here\n\treturn input\n}`,
      rust: `// Write your solution here\npub fn solve(input: &str) -> String {\n    // Your code here\n    input.to_string()\n}`,
      cpp: `#include <iostream>\n#include <string>\n\n// Write your solution here\nstd::string solve(const std::string& input) {\n    // Your code here\n    return input;\n}`,
      java: `// Write your solution here\npublic class Solution {\n    public static Object solve(Object input) {\n        // Your code here\n        return input;\n    }\n}`,
    };
    
    return defaults[lang] || defaults.javascript;
  };
  
  const handleSubmit = async () => {
    if (!challenge) return;
    
    if (!code.trim()) {
      setError('Please write some code before submitting');
      return;
    }
    
    setSubmitting(true);
    setError(null);
    
    try {
      const response = await fetch('/api/submission-create', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          challengeId: challenge.id,
          code,
          language,
          files: files.length > 0 ? files : undefined,
        }),
      });
      
      const data = await response.json();
      
      if (data.success) {
        setSuccess(true);
        setSubmissionResult(data.data);
        
        // Redirect to submission results page after 2 seconds
        setTimeout(() => {
          router.push(`/submission/${data.data.submissionId}`);
        }, 2000);
      } else {
        setError(data.error || 'Submission failed');
      }
    } catch (err) {
      setError('Failed to submit solution');
      console.error(err);
    } finally {
      setSubmitting(false);
    }
  };
  
  const handleLanguageChange = (newLanguage: string) => {
    setLanguage(newLanguage);
    setCode(getDefaultCode(newLanguage));
  };
  
  const handleFileUpload = (uploadedFiles: File[]) => {
    const newFiles = uploadedFiles.map(file => ({
      name: file.name,
      content: '', // In production, read file content
    }));
    setFiles([...files, ...newFiles]);
  };
  
  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[400px]">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }
  
  if (!challenge) {
    return (
      <div className="text-center py-12">
        <AlertCircle className="h-12 w-12 text-destructive mx-auto mb-4" />
        <h2 className="text-2xl font-bold mb-2">Challenge Not Found</h2>
        <p className="text-muted-foreground">
          The challenge you're looking for doesn't exist or you don't have access to it.
        </p>
      </div>
    );
  }
  
  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-3xl font-bold tracking-tight">Submit Solution</h1>
        <p className="text-muted-foreground mt-2">
          Submit your solution for: {challenge.title}
        </p>
      </div>
      
      {error && (
        <Alert variant="destructive">
          <AlertCircle className="h-4 w-4" />
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      )}
      
      {success && (
        <Alert className="bg-green-50 border-green-200">
          <CheckCircle className="h-4 w-4 text-green-600" />
          <AlertDescription className="text-green-800">
            Submission successful! Redirecting to results...
          </AlertDescription>
        </Alert>
      )}
      
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        <div className="lg:col-span-2 space-y-6">
          <Card>
            <CardHeader>
              <CardTitle>Code Editor</CardTitle>
              <CardDescription>
                Write your solution in one of the supported languages
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <LanguageSelector
                languages={challenge.languages}
                selectedLanguage={language}
                onLanguageChange={handleLanguageChange}
              />
              
              <CodeEditor
                code={code}
                language={language}
                onChange={setCode}
                height="400px"
              />
              
              <div className="flex justify-between items-center">
                <div className="text-sm text-muted-foreground">
                  Characters: {code.length} | Lines: {code.split('\n').length}
                </div>
                <Button
                  onClick={handleSubmit}
                  disabled={submitting || success}
                >
                  {submitting && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                  {submitting ? 'Submitting...' : 'Submit Solution'}
                </Button>
              </div>
            </CardContent>
          </Card>
          
          <FileUpload
            onUpload={handleFileUpload}
            allowedTypes={['.js', '.ts', '.py', '.go', '.rs', '.cpp', '.java', '.txt', '.md']}
            maxSize={10 * 1024 * 1024} // 10MB
          />
        </div>
        
        <div className="space-y-6">
          <SubmissionPreview
            code={code}
            language={language}
            challenge={challenge}
          />
          
          <Card>
            <CardHeader>
              <CardTitle>Submission Guidelines</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              <div className="text-sm">
                <p className="font-medium mb-1">Time Limit</p>
                <p className="text-muted-foreground">{challenge.timeLimit} seconds</p>
              </div>
              <div className="text-sm">
                <p className="font-medium mb-1">Memory Limit</p>
                <p className="text-muted-foreground">{challenge.memoryLimit} MB</p>
              </div>
              <div className="text-sm">
                <p className="font-medium mb-1">Test Cases</p>
                <p className="text-muted-foreground">
                  {challenge.testCases ? JSON.parse(challenge.testCases).length : 0} test cases
                </p>
              </div>
              <div className="text-sm">
                <p className="font-medium mb-1">Scoring</p>
                <p className="text-muted-foreground">
                  Based on correctness, performance, and code quality
                </p>
              </div>
            </CardContent>
          </Card>
          
          <Card>
            <CardHeader>
              <CardTitle>Need Help?</CardTitle>
            </CardHeader>
            <CardContent className="space-y-2">
              <a
                href={`/challenge-view-page/${params.challengeId}`}
                className="block text-sm text-primary hover:underline"
              >
                View challenge details
              </a>
              <a
                href="/docs/submission-guide"
                className="block text-sm text-primary hover:underline"
              >
                Read submission guide
              </a>
              <a
                href="/community"
                className="block text-sm text-primary hover:underline"
              >
                Ask in community
              </a>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}