import sys, re
sys.path.insert(0, '/tmp/claude-0/s/394161030896/scratchpad/showcase/assets-work')
import grab
def run(url, pats, ctx=130, maxm=2):
    grab.show(url, pats, ctx, maxm)
if __name__ == '__main__':
    run(sys.argv[1], sys.argv[2:])
