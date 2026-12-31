// Only known admin destinations can be used after signing in.
export function adminDestination(value) {
  return ['/admin/webradio','/admin/regie','/admin/regie/musique','/admin/regie/voix','/admin/interviews/video'].includes(value) ? value : '/admin';
}
